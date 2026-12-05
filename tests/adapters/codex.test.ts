import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { codexAdapter } from '../../src/adapters/codex/index.ts';
import { discoverAgents } from '../../src/cli/scan.ts';
import { aggregateYear } from '../../src/core/aggregate.ts';
import type { Diagnostic, NormalizedEvent } from '../../src/shared/schema.ts';

const root = fileURLToPath(new URL('../../fixtures/codex', import.meta.url));

it('normalizes Codex history, deduplicates forks and counts cumulative usage once', async () => {
  const report: Diagnostic[] = [];
  const env = {
    home: root,
    envVars: { CODEX_HOME: root },
    onDiagnostic: (entry: Diagnostic) => report.push(entry),
  };
  const range = { year: 2026, timeZone: 'UTC' };
  expect(await codexAdapter.detect(env, range)).toMatchObject({
    fileCount: 2,
    partial: false,
  });
  expect(
    await codexAdapter.detect(env, { ...range, year: 2025 }),
  ).toMatchObject({ partial: true });
  const events: NormalizedEvent[] = [];
  for await (const event of codexAdapter.read(env, range)) events.push(event);
  expect(events.filter(({ kind }) => kind === 'user_prompt')).toHaveLength(2);
  expect(
    events.filter(({ kind }) => kind === 'assistant_message'),
  ).toHaveLength(1);
  expect(events.find(({ kind }) => kind === 'tool_call')).toMatchObject({
    filePaths: ['src/route.test.ts'],
  });
  const { combined } = aggregateYear(events, range);
  expect(combined.sessions).toBe(2);
  expect(combined.tokens).toEqual({
    input: 120,
    output: 88,
    cacheRead: 60,
    cacheWrite: 0,
    reasoning: 29,
  });
  expect(combined.places.map(({ key }) => key).sort()).toEqual([
    'desktop',
    'terminal',
  ]);
  expect(report.map(({ code }) => code)).toEqual(['skipped_line']);
});

it('discovers folders separately from commands and reports OpenCode without an adapter', async () => {
  const home = await mkdtemp(join(tmpdir(), 'agents-wrapped-discovery-'));
  try {
    const commands = join(home, 'bin');
    const codexHistory = join(home, 'codex-history');
    await mkdir(commands);
    await mkdir(codexHistory);
    const executable =
      process.platform === 'win32' ? 'opencode.EXE' : 'opencode';
    await writeFile(join(commands, executable), '', { mode: 0o700 });
    const agents = await discoverAgents({
      home,
      envVars: { PATH: commands, CODEX_HOME: codexHistory },
    });
    expect(agents.find(({ id }) => id === 'codex')).toMatchObject({
      command: false,
      historyDirectory: true,
    });
    expect(
      agents.find(({ displayName }) => displayName === 'OpenCode'),
    ).toMatchObject({
      id: null,
      command: true,
      historyDirectory: false,
    });
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
