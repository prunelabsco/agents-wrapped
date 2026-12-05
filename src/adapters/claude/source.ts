import { createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import fastGlob from 'fast-glob';
import { z } from 'zod';
import type { AdapterEnv, Diagnostic, YearRange } from '../../shared/schema.ts';

export const dateTimeSchema = z.iso.datetime({ offset: true });

export function configRoot(env: Pick<AdapterEnv, 'home' | 'envVars'>): string {
  return resolve(env.envVars.CLAUDE_CONFIG_DIR || resolve(env.home, '.claude'));
}

export function localDateFormatter(range: YearRange): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: range.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function dateInYear(date: string, range: YearRange): boolean {
  return date.slice(0, 4) === String(range.year).padStart(4, '0');
}

export function inputDiagnostic(
  report: AdapterEnv['onDiagnostic'] | undefined,
  code: Diagnostic['code'],
  source: 'transcript' | 'history' | 'statistics cache' | 'chat export',
): void {
  const messages = {
    skipped_line: 'Skipped a line in Claude',
    unreadable_file: 'Could not read Claude',
    invalid_file: 'Invalid Claude',
  };
  report?.({ code, message: `${messages[code]} ${source}.` });
}

export async function transcriptFiles(
  env: AdapterEnv,
  report = true,
): Promise<string[]> {
  try {
    return (
      await fastGlob('**/*.jsonl', {
        cwd: resolve(configRoot(env), 'projects'),
        followSymbolicLinks: false,
      })
    ).sort();
  } catch {
    if (report)
      inputDiagnostic(env.onDiagnostic, 'unreadable_file', 'transcript');
    return [];
  }
}

export async function* readJsonLines<T>(
  path: string,
  schema: z.ZodType<T>,
  source: 'transcript' | 'history',
  report?: AdapterEnv['onDiagnostic'],
): AsyncGenerator<T> {
  const input = createReadStream(path, { encoding: 'utf8' });
  const lines = createInterface({ input, crlfDelay: Infinity });
  const onError = (error: NodeJS.ErrnoException) => {
    if (source !== 'history' || error.code !== 'ENOENT') {
      inputDiagnostic(report, 'unreadable_file', source);
    }
    lines.close();
  };
  lines.on('error', onError);
  try {
    for await (const line of lines) {
      if (!line.trim()) continue;

      let value: unknown;
      try {
        value = JSON.parse(line);
      } catch {
        inputDiagnostic(report, 'skipped_line', source);
        continue;
      }
      const row = schema.safeParse(value);
      if (row.success) yield row.data;
      else inputDiagnostic(report, 'skipped_line', source);
    }
  } finally {
    lines.close();
    input.destroy();
  }
}
