import type { YearStats } from '../../shared/schema.ts';

const thresholds = {
  minimumPrompts: 2,
  nightStart: 22,
  nightEnd: 6,
  nightShare: 0.5,
  deepSessionMinutes: 30,
};

interface PersonaSignals {
  promptHours: readonly number[];
  toolCategories: YearStats['toolCategories'];
  delegated: boolean;
  sessionCount: number;
  sessionMinutes: number;
}

export function inferPersona({
  promptHours,
  toolCategories,
  delegated,
  sessionCount,
  sessionMinutes,
}: PersonaSignals): YearStats['persona'] {
  const prompts = promptHours.reduce((sum, count) => sum + count, 0);
  if (prompts < thresholds.minimumPrompts || !sessionCount) return;

  const nightPrompts = promptHours.reduce(
    (sum, count, hour) =>
      hour >= thresholds.nightStart || hour < thresholds.nightEnd
        ? sum + count
        : sum,
    0,
  );
  const edits = toolCategories.find(({ key }) => key === 'edit')?.count ?? 0;
  const exploration = toolCategories.reduce(
    (sum, { key, count }) =>
      key === 'read' || key === 'search' ? sum + count : sum,
    0,
  );
  const approach = edits > exploration ? 'B' : 'E';
  const collaboration = delegated ? 'D' : 'S';
  const hours = nightPrompts / prompts >= thresholds.nightShare ? 'O' : 'L';
  const pace =
    sessionMinutes / sessionCount >= thresholds.deepSessionMinutes ? 'D' : 'Q';

  return { code: `${approach}${collaboration}${hours}${pace}` };
}
