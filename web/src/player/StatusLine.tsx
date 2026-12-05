import { stageWidth, type SceneContext } from '../stage/renderer';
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
  const x = 64;
  const y = 48;
  const width = stageWidth - 2 * x;
  const center = y + 37;
  const progressWidth = 258;
  const progressX = x + width - progressWidth - 24;
  context.fillStyle = colors[0];
  context.strokeStyle = colors[1];
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(x, y, width, 74, 20);
  context.fill();
  context.stroke();

  const dotX = x + 27;
  context.fillStyle = text;
  context.beginPath();
  context.arc(dotX, center, 8, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = colors[4];
  context.textAlign = 'left';
  const statusX = dotX + 20;
  context.fillText(status, statusX, center, progressX - statusX - 22);
  drawProgressBar(
    context,
    progressX,
    center,
    progressWidth,
    position,
    total,
    format,
    palette,
  );
}
