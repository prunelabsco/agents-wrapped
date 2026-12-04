import type { WrappedData } from '../../../src/shared/schema';
import type { AgentId } from '../../../src/shared/schema';
import type { ExportRequest } from './frames';

function baseName({ year, agents }: WrappedData, activeAgent?: AgentId | null) {
  const agent =
    activeAgent ?? (agents.length === 1 ? agents[0]?.agent : 'combined');
  return `agents-wrapped-${year}-${agent ?? 'combined'}`;
}

export function summaryFilename(recap: WrappedData) {
  return `${baseName(recap)}-summary.png`;
}

export function exportFilename(request: ExportRequest, mime: string) {
  const recap = request.data.recap;
  if (!recap) throw new Error('Missing recap');
  if (request.preset === 'card') {
    const index = request.selectedChoice ?? 0;
    const card =
      request.activeSlide === 'trading-cards' &&
      request.data.stats?.cards[index];
    return card
      ? `${baseName(recap)}-card-${card.agent}-${index + 1}.png`
      : summaryFilename(recap);
  }
  const suffix = request.preset === 'story' ? '' : `-${request.activeSlide}`;
  const extension =
    request.preset === 'gif' ? 'gif' : mime.includes('webm') ? 'webm' : 'mp4';
  return `${baseName(recap)}${suffix}.${extension}`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
