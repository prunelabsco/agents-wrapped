import { createReadStream } from 'node:fs';
import type {
  AdapterEnv,
  AgentId,
  Diagnostic,
  NormalizedEvent,
  SourceInfo,
  YearRange,
} from '../shared/schema.ts';
import { yearCalendar } from '../core/time.ts';

export function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function string(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export function recordedSkill(value: unknown, id: string) {
  const name = string(value)?.trim();
  if (name && /^[\w][\w:-]{0,127}$/u.test(name)) return { name, id };
}

export function count(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : 0;
}

export function timestamp(value: unknown) {
  const raw = string(value);
  const parsed = raw === undefined ? NaN : Date.parse(raw);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : undefined;
}

export function diagnostic(
  env: AdapterEnv,
  agent: string,
  code: Diagnostic['code'],
) {
  const message = {
    skipped_line: `Skipped a record in ${agent} transcript.`,
    unreadable_file: `Could not read ${agent} transcript.`,
    invalid_file: `Invalid ${agent} transcript.`,
  };
  env.onDiagnostic({ code, message: message[code] });
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function* jsonLines(file: string, env: AdapterEnv, agent: string) {
  const input = createReadStream(file, { encoding: 'utf8' });
  let line = '';
  let bytes = 0;
  const maximum = 1024 * 1024;
  function decode() {
    if (bytes > maximum) {
      diagnostic(env, agent, 'skipped_line');
      return;
    }
    if (!line.trim()) return;
    const item = record(parseJson(line));
    if (!item) diagnostic(env, agent, 'skipped_line');
    return item;
  }
  try {
    for await (const chunk of input) {
      const parts = String(chunk).split('\n');
      for (const [index, part] of parts.entries()) {
        if (index > 0) {
          const item = decode();
          if (item) yield item;
          line = '';
          bytes = 0;
        }
        bytes += Buffer.byteLength(part);
        if (bytes <= maximum) line += part;
        else line = '';
      }
    }
    const item = decode();
    if (item) yield item;
  } catch {
    diagnostic(env, agent, 'unreadable_file');
  } finally {
    input.destroy();
  }
}

export async function describeSource(
  agent: AgentId,
  displayName: string,
  root: string,
  count: number,
  range: YearRange,
  events: AsyncIterable<NormalizedEvent>,
): Promise<SourceInfo> {
  const calendar = yearCalendar(range);
  let oldestTs: string | undefined;
  let firstDay = Infinity;
  for await (const event of events) {
    if (oldestTs === undefined || event.ts < oldestTs) oldestTs = event.ts;
    const day = calendar.dayIndex(calendar.dateAt(Date.parse(event.ts)).date);
    if (day >= 0 && day < calendar.days) firstDay = Math.min(firstDay, day);
  }
  const partial = firstDay > 20;
  return {
    agent,
    roots: [root],
    fileCount: count,
    oldestTs,
    partial,
    notes: partial ? [`${displayName} transcript coverage is partial.`] : [],
  };
}

export async function* eventsInYear(
  events: AsyncIterable<NormalizedEvent>,
  range: YearRange,
) {
  const calendar = yearCalendar(range);
  for await (const event of events) {
    const day = calendar.dayIndex(calendar.dateAt(Date.parse(event.ts)).date);
    if (day >= 0 && day < calendar.days) yield event;
  }
}
