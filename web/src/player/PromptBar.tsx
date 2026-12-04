import { stageWidth, stageHeight, type SceneContext } from '../stage/renderer';
import { drawBarLabel } from '../stage/scene/text';
import { claudeVariantOne } from '../theme/palettes';

export function drawPromptBar(
  context: SceneContext,
  prompt: string,
  time: number,
  reducedMotion: boolean,
) {
  const { colors, text } = claudeVariantOne;
  const x = 42;
  const y = stageHeight - 164;
  const width = stageWidth - 2 * x;
  const center = y + 58;
  context.fillStyle = colors[0];
  context.strokeStyle = colors[1];
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(x, y, width, 116, 28);
  context.fill();
  context.stroke();

  context.textAlign = 'left';
  context.fillStyle = text;
  context.fillText('>', x + 32, center, 26);
  context.fillStyle = colors[4];
  const end = drawBarLabel(context, prompt, x + 76, center, width - 128);
  if (reducedMotion || time % 1000 < 500) {
    context.fillStyle = text;
    context.fillRect(end.x + 8, end.y - 15, 17, 30);
  }
}
