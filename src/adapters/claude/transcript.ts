import { createHash } from 'node:crypto';
import { basename, resolve } from 'node:path';
import { z } from 'zod';
import type {
  AdapterEnv,
  NormalizedEvent,
  TokenUsage,
  YearRange,
} from '../../shared/schema.ts';
import { recordedSkill } from '../source.ts';
import {
  configRoot,
  dateInYear,
  dateTimeSchema,
  localDateFormatter,
  readJsonLines,
  transcriptFiles,
} from './source.ts';

const rowSchema = z.looseObject({ type: z.string() });
const messageRowSchema = z.object({
  timestamp: dateTimeSchema,
  sessionId: z.string().min(1),
  cwd: z.unknown().optional(),
  entrypoint: z.unknown().optional(),
  agentId: z.unknown().optional(),
  isSidechain: z.unknown().optional(),
  message: z.object({
    id: z.unknown().optional(),
    model: z.unknown().optional(),
    content: z.unknown().optional(),
    usage: z.unknown().optional(),
  }),
});
const auxiliaryTypes = new Set([
  'summary',
  'system',
  'progress',
  'file-history-snapshot',
  'queue-operation',
]);

const toolSchema = z.object({
  type: z.literal('tool_use'),
  name: z.string().min(1),
  id: z.unknown().optional(),
  input: z
    .object({
      file_path: z.unknown().optional(),
      path: z.unknown().optional(),
      command: z.unknown().optional(),
      skill: z.unknown().optional(),
    })
    .optional()
    .catch(undefined),
});
const textSchema = z.object({ type: z.literal('text'), text: z.string() });
const usageSchema = z.object({
  input_tokens: z.unknown().optional(),
  output_tokens: z.unknown().optional(),
  cache_read_input_tokens: z.unknown().optional(),
  cache_creation_input_tokens: z.unknown().optional(),
});

function rawString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : 0;
}

export async function* transcriptRows(
  env: AdapterEnv,
  files: string[],
  report?: AdapterEnv['onDiagnostic'],
) {
  for (const file of files) {
    const path = resolve(configRoot(env), 'projects', file);
    for await (const row of readJsonLines(
      path,
      rowSchema,
      'transcript',
      report,
    )) {
      if (row.type === 'user' || row.type === 'assistant') {
        const parsed = messageRowSchema.safeParse(row);
        if (parsed.success) {
          yield {
            ...parsed.data,
            type: row.type,
            file,
            ts: new Date(parsed.data.timestamp).toISOString(),
          };
          continue;
        }
      }
      if (!auxiliaryTypes.has(row.type)) {
        report?.({
          code: 'skipped_line',
          message: 'Skipped a line in Claude transcript.',
        });
      }
    }
  }
}

export async function* readTranscript(
  env: AdapterEnv,
  range: YearRange,
): AsyncGenerator<NormalizedEvent> {
  const formatter = localDateFormatter(range);
  const sessions = new Set<string>();
  const messages = new Set<string>();
  const tools = new Set<string>();
  const usageEvents = new Map<
    string,
    NormalizedEvent & { usage: TokenUsage }
  >();
  const files = await transcriptFiles(env);
  let ordinal = 0;

  for await (const row of transcriptRows(env, files, env.onDiagnostic)) {
    if (!dateInYear(formatter.format(new Date(row.ts)), range)) continue;

    const isSubagent =
      row.isSidechain === true || row.file.split('/').includes('subagents');
    const child = isSubagent ? (rawString(row.agentId) ?? row.file) : undefined;
    const sessionId = child
      ? JSON.stringify([row.sessionId, child])
      : row.sessionId;
    const cwd = rawString(row.cwd);
    const project = cwd ?? row.file.split('/')[0] ?? '';
    const base = {
      agent: 'claude' as const,
      sessionId,
      ts: row.ts,
      projectKey: createHash('sha256').update(project).digest('hex'),
      projectName: cwd ? basename(cwd) || undefined : undefined,
      entrypoint: rawString(row.entrypoint),
      isSubagent,
    };
    if (!sessions.has(sessionId)) {
      sessions.add(sessionId);
      yield { ...base, kind: 'session_start' };
    }

    const blocks: unknown[] = Array.isArray(row.message.content)
      ? row.message.content
      : [];
    if (row.type === 'user') {
      const text =
        typeof row.message.content === 'string'
          ? row.message.content
          : blocks
              .flatMap((block) => {
                const parsed = textSchema.safeParse(block);
                return parsed.success ? [parsed.data.text] : [];
              })
              .join('\n');
      if (text.trim()) yield { ...base, kind: 'user_prompt', text };
      continue;
    }

    const model = rawString(row.message.model);
    const id = rawString(row.message.id);
    const key = id ? `id:${id}` : `line:${++ordinal}`;
    if (!messages.has(key)) {
      messages.add(key);
      yield { ...base, kind: 'assistant_message', model };
    }
    for (const [index, block] of blocks.entries()) {
      const tool = toolSchema.safeParse(block);
      if (!tool.success) continue;
      const { id: toolId, name, input } = tool.data;
      const toolKey = JSON.stringify([key, rawString(toolId) ?? index]);
      if (tools.has(toolKey)) continue;
      tools.add(toolKey);
      const filePath = rawString(input?.file_path) ?? rawString(input?.path);
      const command = name === 'Bash' ? rawString(input?.command) : undefined;
      const skillCall =
        name === 'Skill' && recordedSkill(input?.skill, toolKey);
      const usedClassicTool =
        /^\s*(?:[\w./-]*\/)?(?:vim|make)(?=[\s;&|]|$)/u.test(command ?? '');
      yield {
        ...base,
        kind: 'tool_call',
        model,
        toolName: name,
        ...(skillCall && { skillCall }),
        ...(usedClassicTool ? { usedClassicTool } : {}),
        filePaths: filePath ? [filePath] : undefined,
      };
    }

    const parsed = usageSchema.safeParse(row.message.usage);
    if (!parsed.success) continue;
    const previous = usageEvents.get(key);
    const usage = {
      input: Math.max(
        previous?.usage.input ?? 0,
        count(parsed.data.input_tokens),
      ),
      output: Math.max(
        previous?.usage.output ?? 0,
        count(parsed.data.output_tokens),
      ),
      cacheRead: Math.max(
        previous?.usage.cacheRead ?? 0,
        count(parsed.data.cache_read_input_tokens),
      ),
      cacheWrite: Math.max(
        previous?.usage.cacheWrite ?? 0,
        count(parsed.data.cache_creation_input_tokens),
      ),
      reasoning: 0,
    };
    usageEvents.set(key, {
      ...base,
      ts: previous?.ts ?? base.ts,
      kind: 'usage',
      model: model ?? previous?.model,
      usage,
    });
  }

  yield* usageEvents.values();
}
