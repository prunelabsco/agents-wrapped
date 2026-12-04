import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { claudeAdapter } from '../src/adapters/claude/index.ts';
import { aggregateYear } from '../src/core/aggregate.ts';
import { normalizeModel } from '../src/core/normalize/models.ts';
import { normalizePlace } from '../src/core/normalize/places.ts';
import { normalizeTool } from '../src/core/normalize/tools.ts';
import { estimateUsageUsd } from '../src/core/pricing.ts';
import type { NormalizedEvent } from '../src/shared/schema.ts';

const range = { year: 2026, timeZone: 'Asia/Jakarta' };

it('aggregates the synthetic Claude transcript and daily fallback', async () => {
  const fixture = fileURLToPath(
    new URL('../fixtures/claude/', import.meta.url),
  );
  const env = {
    home: fixture,
    envVars: { CLAUDE_CONFIG_DIR: fixture },
    onDiagnostic: () => {},
  };
  const events: NormalizedEvent[] = [];
  for await (const event of claudeAdapter.read(env, range)) events.push(event);
  const { combined, perAgent } = aggregateYear(events, range, {
    claude: await claudeAdapter.readFallback(env, range),
  });

  expect(perAgent).toEqual({ claude: combined });
  expect(combined).toMatchObject({
    sessions: 7,
    activeDays: 6,
    promptWords: 16,
    firstPrompt: {
      text: 'Inspect the synthetic fixture.',
      ts: '2026-01-25T12:00:00.000Z',
    },
    bigDay: { date: '2026-01-04', events: 12 },
    tokens: {
      input: 50,
      output: 20,
      cacheRead: 10,
      cacheWrite: 5,
      reasoning: 0,
    },
    tools: [{ key: 'Read', label: 'Read', count: 1 }],
    toolCategories: [{ key: 'read', label: 'read', count: 1 }],
    languages: [{ key: 'typescript', label: 'TypeScript', count: 1 }],
    places: [{ key: 'terminal', label: 'Terminal', count: 5 }],
    models: [
      { key: 'claude-haiku-4-5', label: 'Haiku 4.5', count: 2 },
      { key: 'claude-sonnet-4-6', label: 'Sonnet 4.6', count: 2 },
      { key: 'claude-opus-4-8', label: 'Opus 4.8', count: 1 },
    ],
  });
  expect(combined.valueUsd?.pricingDate).toBe('2026-12-04');
  expect(combined.valueUsd?.amount).toBeCloseTo(0.00046885, 10);
  expect(combined.hours).toBeCloseTo(5 / 60);
  expect(combined.calendar).toHaveLength(365);
  expect(combined.calendar[3]).toBe(12);
  expect(combined.calendar[24]).toBe(5);
  expect(combined.hourHistogram[19]).toBe(21);
  expect(combined.weekdayHistogram[0]).toBe(17);
  expect(combined.projects.map(({ label, count }) => [label, count])).toEqual([
    ['atlas', 3],
    ['sparrow', 2],
  ]);
});

it('filters by the local leap year, deduplicates events and splits gaps over 30 minutes', () => {
  const base = {
    agent: 'claude',
    sessionId: 'shared',
    kind: 'user_prompt',
  } as const;
  const start = {
    ...base,
    ts: '2023-12-31T17:00:00Z',
    text: 'x'.repeat(279) + '😀',
  };
  const { combined, perAgent } = aggregateYear(
    [
      { ...start, ts: '2023-12-31T16:59:59Z' },
      { ...base, ts: '2023-12-31T17:31:00Z', text: 'Same segment' },
      start,
      { ...start, ts: '2024-01-01T00:00:00+07:00' },
      { ...base, ts: '2023-12-31T17:01:00Z', text: '/review changes' },
      { ...start, agent: 'codex', ts: '2023-12-31T17:01:00Z' },
      {
        ...base,
        ts: '2024-02-28T17:00:00Z',
        sessionId: 'leap-day',
        text: 'Leap day',
      },
      { ...start, ts: '2024-12-31T17:00:00Z' },
      { ...base, ts: '2023-12-31T18:02:00Z', text: 'New segment' },
    ],
    { ...range, year: 2024 },
    {
      claude: [
        { date: '2024-01-01', messageCount: 80, sessionCount: 99 },
        { date: '2024-02-27', promptCount: 2 },
      ],
      codex: [{ date: '2024-02-29', messageCount: 3, sessionCount: 1 }],
    },
  );

  expect(combined.calendar).toHaveLength(366);
  expect(combined.calendar[0]).toBe(5);
  expect(combined.calendar[57]).toBe(2);
  expect(combined.calendar[59]).toBe(4);
  expect(combined.sessions).toBe(5);
  expect(combined.hours).toBeCloseTo(1 / 60);
  expect(combined.firstPrompt?.text).toBe('x'.repeat(279));
  expect(combined.skills).toEqual([
    { key: 'review', label: 'review', count: 1 },
  ]);
  expect(perAgent.claude?.sessions).toBe(3);
  expect(perAgent.codex?.calendar[59]).toBe(3);
  expect(perAgent.gemini).toBeUndefined();
});

it('merges model aliases and counts each file once per tool call in both rankings', () => {
  const base = {
    agent: 'claude',
    sessionId: 'demo',
    ts: '2026-02-01T00:00:00Z',
  } as const;
  const events: NormalizedEvent[] = [
    {
      ...base,
      kind: 'assistant_message',
      model: 'claude-3-5-sonnet-20241022',
      entrypoint: 'claude-vscode',
    },
    { ...base, kind: 'assistant_message', model: 'claude-sonnet-3-5-latest' },
    { ...base, kind: 'assistant_message', model: 'Unlisted-Model' },
    {
      ...base,
      kind: 'tool_call',
      toolName: 'apply_patch',
      filePaths: [
        'src/a.ts',
        'src/a.ts',
        'src/b.TSX',
        'C:\\sample\\test.py',
        'odd.unknown',
      ],
    },
    {
      ...base,
      kind: 'tool_call',
      toolName: 'mcp__synthetic__read',
      filePaths: ['src/a.ts'],
    },
    { ...base, kind: 'tool_call', toolName: 'unlisted_tool' },
  ];
  const { combined, perAgent } = aggregateYear(events, range);
  expect(perAgent.claude).toEqual(combined);
  expect(combined.models).toEqual([
    { key: 'claude-sonnet-3-5', label: 'Sonnet 3.5', count: 2 },
    { key: 'Unlisted-Model', label: 'Unlisted-Model', count: 1 },
  ]);
  expect(combined.languages).toEqual([
    { key: 'typescript', label: 'TypeScript', count: 3 },
    { key: 'python', label: 'Python', count: 1 },
  ]);
  expect(combined.toolCategories).toEqual([
    { key: 'edit', label: 'edit', count: 1 },
    { key: 'mcp', label: 'mcp', count: 1 },
    { key: 'other', label: 'other', count: 1 },
  ]);
  expect(combined.places).toEqual([
    { key: 'vscode', label: 'VS Code', count: 1 },
  ]);
});

it('maps documented entrypoints, tool aliases and versioned model families', () => {
  expect(
    [
      'codex_cli_rs',
      'Codex Desktop',
      'claude-vscode',
      'IntelliJ IDEA',
      'sdk-ts',
      'browser',
      'unknown',
    ].map((entrypoint) => normalizePlace(entrypoint).key),
  ).toEqual([
    'terminal',
    'desktop',
    'vscode',
    'jetbrains',
    'sdk',
    'web',
    'other',
  ]);
  expect(
    [
      'Bash',
      'apply_patch',
      'read_file',
      'Grep',
      'web_search_call',
      'Task',
      'mcp__demo__get',
      'constructor',
    ].map(normalizeTool),
  ).toEqual(['shell', 'edit', 'read', 'search', 'web', 'task', 'mcp', 'other']);
  expect(normalizeModel('claude-opus-4-8')).toEqual({
    key: 'claude-opus-4-8',
    label: 'Opus 4.8',
    family: 'opus',
  });
  expect(normalizeModel('gpt-5.2-codex')).toEqual({
    key: 'gpt-5.2-codex',
    label: 'GPT-5.2 Codex',
    family: 'codex',
  });
  expect(normalizeModel('gemini-2.5-flash-preview-2026-01-31')).toEqual({
    key: 'gemini-2.5-flash-preview',
    label: 'Gemini 2.5 Flash Preview',
    family: 'gemini',
  });
});

it('prices cached tokens and reasoning using the request context tier', () => {
  const usage = {
    input: 150_000,
    output: 1_000,
    cacheRead: 50_000,
    cacheWrite: 0,
    reasoning: 600,
  };
  expect(estimateUsageUsd('gemini-3.1-pro-preview', usage)).toBeCloseTo(
    0.322,
    8,
  );
  expect(
    estimateUsageUsd('gemini-3.1-pro-preview', { ...usage, cacheRead: 50_001 }),
  ).toBeCloseTo(0.6380004, 8);
  expect(estimateUsageUsd('gpt-5.2-codex-2025-12-11', usage)).toBeCloseTo(
    0.28525,
    8,
  );
  expect(
    estimateUsageUsd('gpt-5.2-codex', { ...usage, cacheWrite: 1 }),
  ).toBeUndefined();
});

it('keeps estimates for fully priced agents when combined usage includes an unknown model', () => {
  const base = {
    sessionId: 'priced',
    ts: '2026-01-01T00:00:00Z',
    kind: 'usage',
    usage: {
      input: 1_000,
      output: 1_000,
      cacheRead: 1_000,
      cacheWrite: 1_000,
      reasoning: 0,
    },
  } as const;
  const claude = {
    ...base,
    agent: 'claude',
    model: 'claude-opus-4-8',
  } as const;
  const gemini = {
    ...base,
    agent: 'gemini',
    model: 'gemini-3.1-flash-lite',
    usage: { ...base.usage, cacheWrite: 0 },
  } as const;
  const totals = aggregateYear([claude, gemini], range);
  expect(totals.combined.valueUsd?.amount).toBeCloseTo(0.038525, 8);
  const { combined, perAgent } = aggregateYear(
    [claude, { ...base, agent: 'codex', model: 'Unlisted-Model' }],
    range,
  );
  expect(perAgent.claude?.valueUsd).toEqual({
    amount: 0.03675,
    pricingDate: '2026-12-04',
  });
  expect(perAgent.codex?.valueUsd).toBeUndefined();
  expect(combined.valueUsd).toBeUndefined();
  expect(combined.tokens.input).toBe(2_000);
  expect(
    aggregateYear([{ ...base, agent: 'codex' }], range).combined.valueUsd,
  ).toBeUndefined();
  expect(aggregateYear([], range).combined.valueUsd).toBeUndefined();
});
