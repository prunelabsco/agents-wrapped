import type { YearStats } from '../../shared/schema.ts';

const weights = {
  night: -10,
  shorthand: -12,
  emoji: -9,
  polite: 16,
  detailed: 19,
  classicTools: 27,
};

const thresholds = {
  minimumPrompts: 3,
  nightHours: { start: 22, end: 6 },
  frequent: 0.5,
  shortWords: 6,
  longWords: 30,
};

interface DevAgeSignals {
  promptHours: readonly number[];
  words: number;
  shorthand: number;
  polite: number;
  emoji: number;
  classicTools: boolean;
}

export function devAgePromptSignals(text: string) {
  return {
    shorthand:
      /\b(?:pls|plz|idk|lol|tbh|btw|rn|gw|gue|lu|wkwk|bgt|benerin|nggak|gak|ga)\b/iu.test(
        text,
      ),
    polite: /\b(?:tolong|please|thanks|mohon|terima kasih|thank you)\b/iu.test(
      text,
    ),
    emoji: /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(text),
  };
}

export function inferDevAge(signals: DevAgeSignals): YearStats['devAge'] {
  const { promptHours, words, shorthand, polite, emoji, classicTools } =
    signals;
  const prompts = promptHours.reduce((sum, count) => sum + count, 0);
  if (prompts < thresholds.minimumPrompts) return;

  const nightPrompts = promptHours.reduce(
    (sum, count, hour) =>
      hour >= thresholds.nightHours.start || hour < thresholds.nightHours.end
        ? sum + count
        : sum,
    0,
  );
  const averageWords = words / prompts;
  const frequent = prompts * thresholds.frequent;
  const active = {
    night: nightPrompts > frequent,
    shorthand: averageWords <= thresholds.shortWords || shorthand >= frequent,
    emoji: emoji >= frequent,
    polite: polite >= frequent,
    detailed: averageWords >= thresholds.longWords,
    classicTools,
  } satisfies Record<keyof typeof weights, boolean>;
  let age = 35;
  let reason = 'neutral';
  let strongest = 0;
  for (const key of Object.keys(weights) as (keyof typeof weights)[]) {
    if (!active[key]) continue;
    const weight = weights[key];
    age += weight;
    if (Math.abs(weight) > strongest) {
      strongest = Math.abs(weight);
      reason = key;
    }
  }
  return { age: Math.min(95, Math.max(12, age)), reason };
}
