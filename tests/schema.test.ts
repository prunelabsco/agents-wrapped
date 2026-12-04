import { expect, it } from 'vitest';
import { wrappedDataSchema, type YearStats } from '../src/shared/schema.ts';

it('validates a v1 aggregate and rejects a malformed histogram', () => {
  const stats: YearStats = {
    activeDays: 0,
    calendar: Array.from({ length: 365 }, () => 0),
    sessions: 0,
    hours: 0,
    promptWords: 0,
    hourHistogram: Array.from({ length: 24 }, () => 0),
    weekdayHistogram: Array.from({ length: 7 }, () => 0),
    models: [],
    tools: [],
    toolCategories: [],
    skills: [],
    projects: [],
    languages: [],
    useCases: [],
    places: [],
    tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 },
    months: Array.from({ length: 12 }, (_, index) => ({
      month: index + 1,
      narrative: '',
    })),
    persona: { code: 'BOLD' },
    devAge: { age: 35, reason: 'Fixture' },
    twin: { name: 'Fixture', description: 'Fixture' },
    cards: [],
  };
  const data = {
    version: 1,
    year: 2026,
    generatedAt: '2026-12-04T00:00:00.000Z',
    agents: [{ agent: 'claude' }],
    combined: stats,
    perAgent: { claude: stats },
    claudeChat: { conversations: 2, messages: 5 },
    diagnostics: { skippedLines: 0, partial: false, notes: [] },
  };

  expect(wrappedDataSchema.parse(data)).toEqual(data);
  expect(
    wrappedDataSchema.safeParse({
      ...data,
      combined: { ...stats, hourHistogram: [0] },
    }).success,
  ).toBe(false);
});
