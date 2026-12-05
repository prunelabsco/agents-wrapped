import type { SceneCtx } from '../../slides/registry';
import { stageWidth } from '../renderer';
import { wrapText } from './text';

export function drawStat(
  { context, palette }: SceneCtx,
  value: string,
  label: string,
  details = '',
  y = 880,
) {
  const center = stageWidth / 2;
  const width = stageWidth - 160;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = palette.text;
  context.font = '900 260px "Archivo Variable"';
  context.fontStretch = 'expanded';
  const { actualBoundingBoxDescent: descent } = context.measureText(value);
  context.fillText(value, center, y, width);
  context.fontStretch = 'normal';
  context.fillStyle = palette.colors[4];
  context.font = '800 66px "Archivo Variable"';
  const labelY = y + Math.max(170, descent + 60);
  const lines = wrapText(context, label, width);
  lines.forEach((line, index) => {
    context.fillText(line, center, labelY + index * 74, width);
  });
  if (!details) return;
  context.font = '500 46px "Archivo Variable"';
  wrapText(context, details, width).forEach((line, index) => {
    context.fillText(
      line,
      center,
      labelY + (lines.length - 1) * 74 + 101 + index * 56,
      width,
    );
  });
}
