import type { SceneContext } from '../stage/renderer';
import type { Palette } from '../theme/palettes';

export function drawProgressBar(
  context: SceneContext,
  x: number,
  y: number,
  width: number,
  position: number,
  total: number,
  format: Intl.NumberFormat,
  { colors, text }: Palette,
) {
  const label = `${format.format(position)}/${format.format(total)}`;
  const labelWidth = Math.min(context.measureText(label).width, width);
  const trackWidth = width - labelWidth - 20;
  const segments = Math.min(total, 24);
  const filled = Math.ceil((position * segments) / total);
  if (trackWidth >= segments * 4) {
    const step = trackWidth / segments;
    const size = Math.min(12, step - 3);
    for (let index = 0; index < segments; index++) {
      context.fillStyle = index < filled ? text : colors[1];
      context.fillRect(x + index * step, y - 6, size, 12);
    }
  }
  context.fillStyle = text;
  context.textAlign = 'right';
  context.fillText(label, x + width, y, width);
}
