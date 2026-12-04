import type { WrappedData } from '../../../src/shared/schema';

export function summaryFilename({ year, agents }: WrappedData) {
  const agent = agents.length === 1 ? agents[0]?.agent : 'combined';
  return `agents-wrapped-${year}-${agent ?? 'combined'}-summary.png`;
}
