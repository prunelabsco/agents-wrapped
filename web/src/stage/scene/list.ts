import type { YearStats } from '../../../../src/shared/schema';
import { stagger } from '../../fx/stagger';
import type { SceneCtx } from '../../slides/registry';
import { stageWidth } from '../renderer';
import { wrapText } from './text';

export interface StatRow {
  label: string;
  value: string;
}

export function rankRows(
  entries: readonly YearStats['tools'][number][],
  locale: string,
) {
  const format = new Intl.NumberFormat(locale);
  return entries
    .filter(({ count }) => count > 0)
    .slice(0, 5)
    .map(({ label, count }) => ({
      label,
      value: format.format(count),
    }));
}

export function describeRows(title: string, rows: readonly StatRow[]) {
  return [title, ...rows.map(({ label, value }) => `${label}: ${value}`)].join(
    '. ',
  );
}

export function drawRows(
  { context, palette, reducedMotion }: SceneCtx,
  time: number,
  title: string,
  rows: readonly StatRow[],
  note = '',
) {
  const inset = 80;
  const width = stageWidth - inset * 2;
  context.fillStyle = palette.colors[4];
  context.textAlign = 'left';
  context.textBaseline = 'middle';
  context.font = '850 90px "Archivo Variable"';
  const lines = wrapText(context, title, width);
  lines.forEach((line, index) => {
    context.fillText(line, inset, 530 + index * 102, width);
  });
  const start = 598 + (lines.length - 1) * 102;

  rows.forEach(({ label, value }, index) => {
    const show = stagger(index, time, { reducedMotion });
    const y = start + index * 168 + (1 - show) * 22;
    context.globalAlpha = show;
    context.fillStyle = palette.colors[0];
    context.fillRect(inset, y, width, 145);
    context.strokeStyle = palette.colors[2];
    context.lineWidth = 3;
    context.strokeRect(inset, y, width, 145);

    context.font = '700 54px "JetBrains Mono Variable"';
    const valueWidth = Math.min(280, context.measureText(value).width);
    context.textAlign = 'right';
    context.fillStyle = palette.text;
    context.fillText(value, stageWidth - inset - 28, y + 73, valueWidth);

    context.font = '700 48px "Archivo Variable"';
    context.textAlign = 'left';
    context.fillStyle = palette.colors[4];
    const labelWidth = width - valueWidth - 88;
    const labelLines = wrapText(context, label, labelWidth);
    const visible =
      labelLines.length > 2
        ? [labelLines[0] ?? '', `${labelLines[1] ?? ''}…`]
        : labelLines;
    visible.forEach((line, lineIndex) => {
      context.fillText(
        line,
        inset + 28,
        y + 73 + (lineIndex - (visible.length - 1) / 2) * 53,
        labelWidth,
      );
    });
  });
  context.globalAlpha = 1;
  if (!note) return;
  context.font = '500 42px "Archivo Variable"';
  context.fillStyle = palette.colors[4];
  wrapText(context, note, width).forEach((line, index) => {
    context.fillText(
      line,
      inset,
      start + rows.length * 168 + 18 + index * 50,
      width,
    );
  });
}
