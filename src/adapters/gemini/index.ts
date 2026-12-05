import { stat } from 'node:fs/promises';
import { basename, dirname, isAbsolute, resolve } from 'node:path';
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
  record,
  recordedSkill,
  string,
  timestamp,
} from '../source.ts';
import { legacyRows } from './legacy.ts';

const agent = 'gemini';
const displayName = 'Gemini CLI';

async function filesFrom(root: string, env: AdapterEnv) {
  try {
    return (
      await fastGlob('tmp/*/chats/session-*.{json,jsonl}', {
        cwd: root,
        followSymbolicLinks: false,
      })
    ).sort();
  } catch {
    diagnostic(env, displayName, 'unreadable_file');
    return [];
  }
}

function messageOf(row: Record<string, unknown>) {
  return record(row.message) ?? row;
}

function toolCalls(message: Record<string, unknown>) {
  const values: unknown[] = Array.isArray(message.toolCalls)
    ? message.toolCalls
    : [];
  return values.map(record).filter((tool) => tool !== undefined);
}

function fileArgs(tool: Record<string, unknown>) {
  const args = record(tool.args);
  return [
    ...new Set(
      [args?.path, args?.file_path, args?.filePath, args?.dir_path].flatMap(
        (value) => string(value) ?? [],
      ),
    ),
  ];
}

function projectNameFrom(row: Record<string, unknown>) {
  const message = messageOf(row);
  const cwd = string(row.cwd) ?? string(row.projectRoot) ?? string(message.cwd);
  if (cwd) return basename(cwd) || undefined;
  for (const tool of toolCalls(message)) {
    const path = fileArgs(tool).find((value) => isAbsolute(value));
    if (!path) continue;
    const rootFromSource = /^(.*?)\/(?:src|lib|tests?|app)\//u.exec(path)?.[1];
    const directory =
      rootFromSource ||
      (record(tool.args)?.dir_path === path ? path : dirname(path));
    return basename(directory) || undefined;
  }
}

function rows(file: string, env: AdapterEnv) {
  return file.endsWith('.jsonl')
    ? jsonLines(file, env, displayName)
    : legacyRows(file, env);
}

function promptOf(content: unknown) {
  return (
    string(content) ??
    (Array.isArray(content)
      ? content
          .flatMap((piece) => string(record(piece)?.text ?? piece) ?? [])
          .join('\n')
      : '')
  );
}

function placeOf(row: Record<string, unknown>) {
  const marker = string(row.entrypoint) ?? string(row.client);
  return row.ideMode === true ||
    marker === 'ide' ||
    marker?.toLowerCase().includes('vscode')
    ? 'vscode'
    : undefined;
}

async function* readFiles(
  root: string,
  files: readonly string[],
  env: AdapterEnv,
): AsyncGenerator<NormalizedEvent> {
  const seen = new Set<string>();
  const projectOrdinals = new Map<string, number>();
  for (const relative of files) {
    const path = resolve(root, relative);
    const projectKey = relative.split('/')[1] ?? relative;
    if (!projectOrdinals.has(projectKey))
      projectOrdinals.set(projectKey, projectOrdinals.size + 1);
    let projectName: string | undefined;
    const silent = { ...env, onDiagnostic: () => {} };
    for await (const row of rows(path, silent)) {
      projectName = projectNameFrom(row);
      if (projectName) break;
    }
    projectName ??= `project #${projectOrdinals.get(projectKey)}`;
    let sessionId = basename(relative);
    let entrypoint = 'terminal';
    for await (const row of rows(path, env)) {
      sessionId = string(row.sessionId) ?? sessionId;
      entrypoint = placeOf(row) ?? entrypoint;
      const message = messageOf(row);
      const type = string(message.type);
      if (!type && row.sessionId) continue;
      if (type === 'session_start' || type === 'session_meta') continue;
      const ts = timestamp(message.timestamp);
      if (!ts || !type) {
        diagnostic(env, displayName, 'skipped_line');
        continue;
      }
      const id = string(message.id);
      const key = id && JSON.stringify([sessionId, id]);
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);

      const model = string(message.model);
      const base = {
        agent,
        sessionId,
        ts,
        model,
        projectKey,
        projectName,
        entrypoint: placeOf(message) ?? entrypoint,
      } as const;
      if (type === 'user') {
        const text = promptOf(message.content);
        if (text.trim()) yield { ...base, kind: 'user_prompt', text };
      } else if (type === 'gemini') {
        yield { ...base, kind: 'assistant_message' };
        for (const [index, tool] of toolCalls(message).entries()) {
          const toolName = string(tool.name);
          const skillCall =
            toolName === 'activate_skill' &&
            recordedSkill(
              record(tool.args)?.name,
              JSON.stringify([id, string(tool.id) ?? index]),
            );
          if (toolName)
            yield {
              ...base,
              kind: 'tool_call',
              toolName,
              ...(skillCall && { skillCall }),
              filePaths: fileArgs(tool),
            };
        }
        const tokens = record(message.tokens);
        if (!tokens) continue;
        const input = count(tokens.input);
        const cacheRead = Math.min(input, count(tokens.cached));
        const reasoning = count(tokens.thoughts);
        const output = count(tokens.output);
        const total = count(tokens.total);
        const alreadyIncluded =
          total > 0 &&
          input + output + count(tokens.tool) === total &&
          reasoning <= output;
        if (input || output || reasoning)
          yield {
            ...base,
            kind: 'usage',
            usage: {
              input: input - cacheRead,
              output: alreadyIncluded ? output : output + reasoning,
              cacheRead,
              cacheWrite: 0,
              reasoning,
            },
          };
      } else if (
        !['info', 'warning', 'error', 'compression', 'system'].includes(type)
      ) {
        diagnostic(env, displayName, 'skipped_line');
      }
    }
  }
}

export function geminiRoot(env: Pick<AdapterEnv, 'home'>) {
  return resolve(env.home, '.gemini');
}

export const geminiAdapter = {
  id: agent,
  displayName,
  async detect(env, range) {
    const root = geminiRoot(env);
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
    const root = geminiRoot(env);
    yield* eventsInYear(
      readFiles(root, await filesFrom(root, env), env),
      range,
    );
  },
} satisfies AgentAdapter;
