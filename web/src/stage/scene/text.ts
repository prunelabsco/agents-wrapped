import type { SceneContext } from '../renderer';

export function drawBarLabel(
  context: SceneContext,
  label: string,
  x: number,
  y: number,
  width: number,
) {
  const words = label.split(/\s+/);
  let firstLine = words.shift() ?? '';
  while (
    words.length &&
    context.measureText(`${firstLine} ${words[0]}`).width <= width
  ) {
    firstLine += ` ${words.shift()}`;
  }

  if (words.length) {
    context.fillText(firstLine, x, y - 20, width);
    y += 20;
  }
  const lastLine = words.join(' ') || firstLine;
  context.fillText(lastLine, x, y, width);
  return { x: x + Math.min(width, context.measureText(lastLine).width), y };
}
