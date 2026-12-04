import { stageWidth, type SceneContext } from '../stage/renderer';
import { drawBarLabel } from '../stage/scene/text';
import type { SlideProps } from '../slides/registry';
import type { Palette } from '../theme/palettes';
import { drawProgressBar } from './ProgressBar';

export function formatSlideStatus({ data, t }: SlideProps, label: string) {
  const agent = data.recap?.agents[0]?.agent;
  return agent ? `${t(agent)} · ${label}` : label;
}

export function drawStatusLine(
  context: SceneContext,
  status: string,
  position: number,
  total: number,
  format: Intl.NumberFormat,
  palette: Palette,
) {
  const { colors, text } = palette;
  const x = 42;
  const y = 42;
  const width = stageWidth - 2 * x;
  const center = y + 46;
  const progressX = x + width - 338;
  context.fillStyle = colors[0];
  context.strokeStyle = colors[1];
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(x, y, width, 92, 24);
  context.fill();
  context.stroke();

  if (position > 1) {
    context.strokeStyle = text;
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(x + 40, center - 12);
    context.lineTo(x + 28, center);
    context.lineTo(x + 40, center + 12);
    context.stroke();
  }

  const dotX = x + (position > 1 ? 74 : 36);
  context.fillStyle = text;
  context.beginPath();
  context.arc(dotX, center, 8, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = colors[4];
  context.textAlign = 'left';
  drawBarLabel(context, status, dotX + 26, center, progressX - dotX - 50);
  drawProgressBar(
    context,
    progressX,
    center,
    300,
    position,
    total,
    format,
    palette,
  );
}
