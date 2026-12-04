import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { z } from 'zod';
import type {
  AdapterEnv,
  DailyFallbackStats,
  YearRange,
} from '../../shared/schema.ts';
import {
  configRoot,
  dateInYear,
  inputDiagnostic,
  localDateFormatter,
  readJsonLines,
  transcriptFiles,
} from './source.ts';
import { transcriptRows } from './transcript.ts';

const historySchema = z.object({
  timestamp: z.int().min(-8.64e15).max(8.64e15),
});
const countSchema = z.int().nonnegative();
const dailyRowSchema = z.object({
  date: z.iso.date(),
  messageCount: countSchema.optional().catch(undefined),
  sessionCount: countSchema.optional().catch(undefined),
});
const cacheSchema = z.object({ dailyActivity: z.array(z.unknown()) });

async function readCache(env: AdapterEnv): Promise<unknown[]> {
  let content: string;
  try {
    content = await readFile(
      resolve(configRoot(env), 'stats-cache.json'),
      'utf8',
    );
  } catch (error) {
    if (!(
      error instanceof Error &&
      'code' in error &&
      error.code === 'ENOENT'
    )) {
      inputDiagnostic(env.onDiagnostic, 'unreadable_file', 'statistics cache');
    }
    return [];
  }

  try {
    const value: unknown = JSON.parse(content);
    return cacheSchema.parse(value).dailyActivity;
  } catch {
    inputDiagnostic(env.onDiagnostic, 'invalid_file', 'statistics cache');
    return [];
  }
}

export async function readFallback(
  env: AdapterEnv,
  range: YearRange,
): Promise<DailyFallbackStats[]> {
  const formatter = localDateFormatter(range);
  const covered = new Set<string>();
  for await (const row of transcriptRows(
    env,
    await transcriptFiles(env, false),
  )) {
    covered.add(formatter.format(new Date(row.ts)));
  }

  const days = new Map<string, DailyFallbackStats>();
  for (const value of await readCache(env)) {
    const row = dailyRowSchema.safeParse(value);
    if (!row.success) {
      inputDiagnostic(env.onDiagnostic, 'invalid_file', 'statistics cache');
      continue;
    }
    const { date, messageCount, sessionCount } = row.data;
    if (!dateInYear(date, range) || covered.has(date)) continue;
    if (messageCount !== undefined || sessionCount !== undefined) {
      days.set(date, { date, messageCount, sessionCount });
    }
  }
  for await (const row of readJsonLines(
    resolve(configRoot(env), 'history.jsonl'),
    historySchema,
    'history',
    env.onDiagnostic,
  )) {
    const date = formatter.format(new Date(row.timestamp));
    if (!dateInYear(date, range) || covered.has(date)) continue;
    const counts = days.get(date) ?? { date };
    counts.promptCount = (counts.promptCount ?? 0) + 1;
    days.set(date, counts);
  }

  return [...days.values()].sort((left, right) =>
    left.date.localeCompare(right.date),
  );
}
