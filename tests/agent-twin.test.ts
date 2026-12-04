import { expect, it } from 'vitest';
import { inferTwin, matchTwin } from '../src/core/heuristics/agent-twin.ts';
import { twinArchetypes } from '../src/core/heuristics/twin-archetypes.ts';

it('recognizes the ideal vectors and resolves a tie in declaration order', () => {
  for (const [id, vector] of Object.entries(twinArchetypes))
    expect(matchTwin(vector)).toBe(id);
  expect(matchTwin([0.5, 0.9, 0.65, 0])).toBe('dawnArchitect');
});

it('needs sufficient prompts and uses night work, prompt length, edits and delegation', () => {
  const signals = {
    promptHours: [2],
    words: 52,
    toolCategories: [{ key: 'edit', label: 'Edit', count: 10 }],
    delegated: false,
  };
  expect(inferTwin(signals)).toBeUndefined();
  expect(inferTwin({ ...signals, promptHours: [5], words: 10 })).toEqual({
    id: 'nightFixer',
  });
  expect(
    inferTwin({ ...signals, promptHours: [5], words: 87, delegated: true }),
  ).toEqual({
    id: 'midnightCaptain',
  });
});
