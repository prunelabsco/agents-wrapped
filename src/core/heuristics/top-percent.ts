import type { YearStats } from '../../shared/schema.ts';

const benchmark = [
  { days: 260, percent: 1 },
  { days: 180, percent: 5 },
  { days: 90, percent: 10 },
  { days: 45, percent: 25 },
  { days: 15, percent: 50 },
  { days: 1, percent: 100 },
] as const;

export function estimateTopPercent(
  activeDays: number,
  partial: boolean,
): YearStats['topPercent'] {
  if (partial) return;
  const tier = benchmark.find(({ days }) => activeDays >= days);
  return tier ? { percent: tier.percent } : undefined;
}
