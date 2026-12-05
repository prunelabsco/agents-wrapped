import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { geminiAdapter } from '../../src/adapters/gemini/index.ts';
import { aggregateYear } from '../../src/core/aggregate.ts';
import type { Diagnostic, NormalizedEvent } from '../../src/shared/schema.ts';

const home = fileURLToPath(new URL('../../fixtures/gemini', import.meta.url));

it('normalizes legacy documents and JSONL, with retention, IDE and token accounting', async () => {
  const report: Diagnostic[] = [];
  const env = {
    home,
    envVars: {},
    onDiagnostic: (entry: Diagnostic) => report.push(entry),
  };
  const range = { year: 2026, timeZone: 'UTC' };
  expect(await geminiAdapter.detect(env, range)).toMatchObject({
    fileCount: 2,
    partial: true,
  });
  const events: NormalizedEvent[] = [];
  for await (const event of geminiAdapter.read(env, range)) events.push(event);
  expect(events.filter(({ kind }) => kind === 'user_prompt')).toHaveLength(2);
  expect(events.find(({ sessionId }) => sessionId === 'legacy')).toMatchObject({
    projectName: 'Harbor',
  });
  expect(
    events.find(({ sessionId }) => sessionId === 'streaming'),
  ).toMatchObject({ projectName: 'project #2', entrypoint: 'vscode' });
  const { combined } = aggregateYear(events, range);
  expect(combined.tokens).toEqual({
    input: 115,
    output: 90,
    cacheRead: 95,
    cacheWrite: 0,
    reasoning: 30,
  });
  expect(combined.sessions).toBe(2);
  expect(combined.languages).toMatchObject([{ key: 'typescript', count: 1 }]);
  expect(combined.skills).toEqual([
    { key: 'review', label: 'review', count: 1 },
  ]);
  expect(report.map(({ code }) => code)).toEqual(['skipped_line']);
});
