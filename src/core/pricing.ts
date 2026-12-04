import type { TokenUsage } from '../shared/schema.ts';
import { normalizeModel } from './normalize/models.ts';

export const pricingDate = '2026-12-04';

type TokenRates = readonly [
  input: number,
  output: number,
  cacheRead: number,
  cacheWrite?: number,
];

interface ModelPrice {
  base: TokenRates;
  longContext?: { above: number; rates: TokenRates };
}

const opus: ModelPrice = { base: [5, 25, 0.5, 6.25] };
const earlyOpus: ModelPrice = { base: [15, 75, 1.5, 18.75] };
const sonnet4: ModelPrice = { base: [3, 15, 0.3, 3.75] };

// USD per million tokens at standard text API rates. Sources are in COMPONENTS.md §3.
const prices = new Map<string, ModelPrice>([
  ['claude-opus-5-5', { base: [4, 20, 0.2, 5] }],
  ['claude-opus-5', opus],
  ['claude-opus-4-8', opus],
  ['claude-opus-4-7', opus],
  ['claude-opus-4-6', opus],
  ['claude-opus-4-5', opus],
  ['claude-opus-4-1', earlyOpus],
  ['claude-opus-4', earlyOpus],
  ['claude-sonnet-5-5', { base: [2, 10, 0.1, 2.5] }],
  ['claude-sonnet-5', { base: [2, 10, 0.2, 2.5] }],
  ['claude-sonnet-4-6', sonnet4],
  ['claude-sonnet-4-5', sonnet4],
  ['claude-sonnet-4', sonnet4],
  [
    'claude-haiku-5-5',
    {
      base: [0.1, 0.5, 0.01, 0.125],
      longContext: { above: 100_000, rates: [0.5, 2.5, 0.05, 0.625] },
    },
  ],
  ['claude-haiku-4-5', { base: [1, 5, 0.1, 1.25] }],
  [
    'gpt-6.2-sol',
    {
      base: [2, 10, 0.1, 2.5],
      longContext: { above: 272_000, rates: [4, 15, 0.2, 5] },
    },
  ],
  [
    'gpt-6.2-astra',
    {
      base: [8, 40, 0.4, 10],
      longContext: { above: 272_000, rates: [16, 60, 0.8, 20] },
    },
  ],
  ['gpt-5.2-codex', { base: [1.75, 14, 0.175] }],
  ['gpt-5.1-codex', { base: [1.25, 10, 0.125] }],
  ['gemini-4-carbon', { base: [4, 20, 0.2] }],
  ['gemini-4-neon', { base: [3, 15, 0.15] }],
  ['gemini-4-hydrogen', { base: [1.5, 7.5, 0.075] }],
  [
    'gemini-3.1-pro-preview',
    {
      base: [2, 12, 0.2],
      longContext: { above: 200_000, rates: [4, 18, 0.4] },
    },
  ],
  ['gemini-3.1-flash-lite', { base: [0.25, 1.5, 0.025] }],
  ['gemini-2.5-flash-lite', { base: [0.1, 0.4, 0.01] }],
]);

export function estimateUsageUsd(
  model: string | undefined,
  usage: TokenUsage,
): number | undefined {
  const { input, output, cacheRead, cacheWrite, reasoning } = usage;
  const promptSize = input + cacheRead + cacheWrite;
  if (reasoning > output) return undefined;
  if (promptSize === 0 && output === 0) return 0;
  if (!model) return undefined;

  const price = prices.get(normalizeModel(model).key);
  if (!price) return undefined;

  const tier = price.longContext;
  const rates = tier && promptSize > tier.above ? tier.rates : price.base;
  const [inputRate, outputRate, cacheReadRate, cacheWriteRate] = rates;
  if (cacheWrite > 0 && cacheWriteRate === undefined) return undefined;

  return (
    (input * inputRate +
      output * outputRate +
      cacheRead * cacheReadRate +
      cacheWrite * (cacheWriteRate ?? 0)) /
    1_000_000
  );
}
