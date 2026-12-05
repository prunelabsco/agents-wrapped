import { createHash } from 'node:crypto';
import { stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import fastGlob from 'fast-glob';
import type {
  AdapterEnv,
  AgentAdapter,
  NormalizedEvent,
} from '../../shared/schema.ts';
import {
  count,
  describeSource,
  diagnostic,
  eventsInYear,
  jsonLines,
  parseJson,
  record,
  string,
  timestamp,
} from '../source.ts';

const agent = 'codex';
const displayName = 'Codex';

export function codexRoot(env: Pick<AdapterEnv, 'home' | 'envVars'>) {
  return resolve(env.envVars.CODEX_HOME || resolve(env.home, '.codex'));
}

async function filesFrom(root: string, env: AdapterEnv) {
  try {
    const files = await fastGlob(
      ['sessions/*/*/*/rollout-*.jsonl', 'archived_sessions/rollout-*.jsonl'],
      {
        cwd: root,
        followSymbolicLinks: false,
      },
    );
    return files
      .filter((file) =>
        /^(?:sessions\/\d{4}\/\d{2}\/\d{2}|archived_sessions)\//u.test(file),
      )
      .sort();
  } catch {
    diagnostic(env, displayName, 'unreadable_file');
    return [];
  }
}

function rawUsage(data: Record<string, unknown>) {
  return [
    count(data.input_tokens),
    count(data.output_tokens),
    count(data.cached_input_tokens),
    count(data.reasoning_output_tokens),
  ] as const;
}

function fileArgs(toolName: string, payload: Record<string, unknown>) {
  const raw = string(payload.arguments) ?? string(payload.input) ?? '';
  const args = record(parseJson(raw)) ?? record(payload.arguments);
  if (toolName === 'apply_patch') {
    const patch = string(args?.patch) ?? raw;
    return [
      ...new Set(
        [
          ...patch.matchAll(
            /^\*\*\* (?:Add|Update|Delete|Move to) (?:File: )?([^\r\n]+)/gmu,
          ),
        ].flatMap((match) => (match[1] ? [match[1].trim()] : [])),
      ),
    ];
  }
  return [string(args?.file_path), string(args?.path)].filter(
    (path) => path !== undefined,
  );
}

async function* readFiles(
  root: string,
  files: readonly string[],
  env: AdapterEnv,
): AsyncGenerator<NormalizedEvent> {
  // Identical serialized events in forks and active/archive mirrors keep the first session.
  const seen = new Map<string, string>();
  for (const file of [...files].sort(
    (a, b) =>
      Number(a.startsWith('archived')) - Number(b.startsWith('archived')) ||
      a.localeCompare(b),
  )) {
    let sessionId = basename(file, '.jsonl');
    let projectName: string | undefined;
    let projectKey: string | undefined;
    let entrypoint: string | undefined;
    let model: string | undefined;
    let totals = [0, 0, 0, 0];
    let modern = false;
    const ids = new Set<string>();
    for await (const line of jsonLines(resolve(root, file), env, displayName)) {
      const ts = timestamp(line.timestamp);
      const payload = record(line.payload);
      const type = string(line.type);
      if (!ts || !payload || !type) {
        diagnostic(env, displayName, 'skipped_line');
        continue;
      }

      const kind = string(payload.type);
      if (type === 'session_meta') {
        sessionId = string(payload.id) ?? sessionId;
        const cwd = string(payload.cwd);
        projectName = cwd ? basename(cwd) || undefined : undefined;
        projectKey = cwd
          ? createHash('sha256').update(cwd).digest('hex')
          : undefined;
        entrypoint = string(payload.originator);
        continue;
      }
      if (type === 'turn_context') {
        model = string(payload.model) ?? model;
        continue;
      }
      const base = {
        agent,
        sessionId,
        ts,
        projectName,
        projectKey,
        entrypoint,
        model,
      } as const;
      let event: NormalizedEvent | undefined;
      if (type === 'event_msg' && kind === 'user_message') {
        const text = string(payload.message);
        if (text) event = { ...base, kind: 'user_prompt', text };
      } else if (
        type === 'response_item' &&
        kind === 'message' &&
        payload.role === 'assistant'
      ) {
        event = {
          ...base,
          kind: 'assistant_message',
          model: string(payload.model) ?? model,
        };
      } else if (
        type === 'response_item' &&
        (kind === 'function_call' ||
          kind === 'custom_tool_call' ||
          kind === 'web_search_call')
      ) {
        const toolName =
          string(payload.name) ??
          (kind === 'web_search_call' ? 'web_search' : undefined);
        if (toolName) {
          const args =
            record(parseJson(string(payload.arguments) ?? '')) ??
            record(payload.arguments);
          const command = string(args?.command) ?? '';
          const usedClassicTool =
            /^(?:\s*|.*\/)(?:vim|make)(?=[\s;&|]|$)/u.test(command);
          event = {
            ...base,
            kind: 'tool_call',
            toolName,
            filePaths: fileArgs(toolName, payload),
            ...(usedClassicTool && { usedClassicTool }),
          };
        }
      } else if (
        type === 'token_usage_record' ||
        (type === 'event_msg' &&
          (kind === 'token_count' || kind === 'token_usage_record'))
      ) {
        const isModern =
          kind === 'token_usage_record' || type === 'token_usage_record';
        if (modern && !isModern) continue;
        modern ||= isModern;
        const info = record(payload.info) ?? payload;
        const cumulative = record(info.total_token_usage);
        const last = record(info.last_token_usage) ?? record(info.usage);
        let delta = [0, 0, 0, 0];
        if (cumulative) {
          const reported = rawUsage(cumulative);
          delta = reported.map((number, index) =>
            Math.max(0, number - (totals[index] ?? 0)),
          );
          totals = [...reported];
        } else if (last) {
          delta = [...rawUsage(last)];
          totals = totals.map((value, index) => value + (delta[index] ?? 0));
        }
        const [input = 0, output = 0, cached = 0, reasoning = 0] = delta;
        if (input || output || cached || reasoning)
          event = {
            ...base,
            kind: 'usage',
            usage: {
              input: Math.max(0, input - cached),
              cacheRead: cached,
              cacheWrite: 0,
              output,
              reasoning: Math.min(reasoning, output),
            },
          };
      } else if (type !== 'event_msg' && type !== 'response_item') {
        diagnostic(env, displayName, 'skipped_line');
      }
      if (!event) continue;

      const id = string(payload.id) ?? string(payload.call_id);
      if (id && ids.has(id)) continue;
      if (id) ids.add(id);
      const key = createHash('sha256')
        .update(JSON.stringify([ts, projectKey, type, payload]))
        .digest('hex');
      if (seen.has(key) && seen.get(key) !== file) continue;
      seen.set(key, file);
      yield event;
    }
  }
}

export const codexAdapter = {
  id: agent,
  displayName,
  async detect(env, range) {
    const root = codexRoot(env);
    if (!(await stat(root).catch(() => undefined))?.isDirectory()) return null;
    const files = await filesFrom(root, env);
    return describeSource(
      agent,
      displayName,
      root,
      files.length,
      range,
      readFiles(root, files, { ...env, onDiagnostic: () => {} }),
    );
  },
  async *read(env, range) {
    const root = codexRoot(env);
    yield* eventsInYear(
      readFiles(root, await filesFrom(root, env), env),
      range,
    );
  },
} satisfies AgentAdapter;
