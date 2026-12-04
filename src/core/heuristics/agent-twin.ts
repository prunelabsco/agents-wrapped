import type { TwinId, YearStats } from '../../shared/schema.ts';
import { twinArchetypes } from './twin-archetypes.ts';

const settings = {
  minimumPrompts: 3,
  nightStart: 22,
  nightEnd: 6,
  detailedPromptWords: 35,
};

type StyleVector = readonly [number, number, number, number];

function similarity(actual: StyleVector, ideal: StyleVector) {
  // Compare both ends of each axis so a zero still carries information.
  let dot = 0;
  let actualLength = 0;
  let idealLength = 0;
  for (const [index, left] of actual.entries()) {
    const right = ideal[index] ?? 0;
    dot += left * right + (1 - left) * (1 - right);
    actualLength += left ** 2 + (1 - left) ** 2;
    idealLength += right ** 2 + (1 - right) ** 2;
  }
  return dot / Math.sqrt(actualLength * idealLength);
}

export function matchTwin(style: StyleVector): TwinId {
  let winner: TwinId = 'dawnArchitect';
  let best = -Infinity;
  for (const id of Object.keys(twinArchetypes) as TwinId[]) {
    const score = similarity(style, twinArchetypes[id]);
    if (score > best + 1e-12) {
      best = score;
      winner = id;
    }
  }
  return winner;
}

export function inferTwin({
  promptHours,
  words,
  toolCategories,
  delegated,
}: {
  promptHours: readonly number[];
  words: number;
  toolCategories: YearStats['toolCategories'];
  delegated: boolean;
}) {
  const prompts = promptHours.reduce((sum, count) => sum + count, 0);
  if (prompts < settings.minimumPrompts) return;
  const nights = promptHours.reduce(
    (sum, count, hour) =>
      hour >= settings.nightStart || hour < settings.nightEnd
        ? sum + count
        : sum,
    0,
  );
  const edits = toolCategories.find(({ key }) => key === 'edit')?.count ?? 0;
  const reads = toolCategories.reduce(
    (sum, { key, count }) =>
      key === 'read' || key === 'search' ? sum + count : sum,
    0,
  );
  return {
    id: matchTwin([
      nights / prompts,
      Math.min(1, words / prompts / settings.detailedPromptWords),
      edits + reads ? edits / (edits + reads) : 0.5,
      Number(delegated),
    ]),
  };
}
