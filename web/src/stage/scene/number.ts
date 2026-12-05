import type { SceneCtx } from '../../slides/registry';
import { stageWidth } from '../renderer';
import { wrapText } from './text';

export function drawStat(
  { context, palette }: SceneCtx,
  value: string,
  label: string,
  details = '',
  { y = 880, panel = false } = {},
) {
  const center = stageWidth / 2;
  const width = stageWidth - 160;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '900 260px "Archivo Variable"';
  context.fontStretch = 'expanded';
  const valueMetrics = context.measureText(value);
  const descent = panel
    ? valueMetrics.fontBoundingBoxDescent
    : valueMetrics.actualBoundingBoxDescent;
  context.fontStretch = 'normal';
  context.font = '800 66px "Archivo Variable"';
  const labelY = y + Math.max(170, descent + 60);
  const lines = wrapText(context, label, width);
  const lastLabelY = labelY + (lines.length - 1) * 74;
  const detailsY = lastLabelY + 101;
  context.font = '500 46px "Archivo Variable"';
  const detailLines = details ? wrapText(context, details, width) : [];

  if (panel) {
    const top = y - valueMetrics.fontBoundingBoxAscent - 40;
    const bottom =
      (detailLines.length
        ? detailsY + (detailLines.length - 1) * 56
        : lastLabelY) + 68;
    context.save();
    context.fillStyle = palette.colors[0];
    context.strokeStyle = palette.colors[2];
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(58, top, stageWidth - 116, bottom - top, 36);
    context.fill();
    context.stroke();
    context.restore();
  }

  context.fillStyle = palette.text;
  context.font = '900 260px "Archivo Variable"';
  context.fontStretch = 'expanded';
  context.fillText(value, center, y, width);
  context.fontStretch = 'normal';
  context.fillStyle = palette.colors[4];
  context.font = '800 66px "Archivo Variable"';
  lines.forEach((line, index) => {
    context.fillText(line, center, labelY + index * 74, width);
  });
  if (!detailLines.length) return;
  context.font = '500 46px "Archivo Variable"';
  detailLines.forEach((line, index) => {
    context.fillText(line, center, detailsY + index * 56, width);
  });
}
