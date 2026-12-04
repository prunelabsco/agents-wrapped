import type { Messages } from '../i18n/en';
import { claudeVariantOne } from '../theme/palettes';

export const stageWidth = 1080;
export const stageHeight = 1920;
export const stageFont = '600 35px "JetBrains Mono Variable"';

export function drawScaffold(
  context: CanvasRenderingContext2D,
  messages: Messages,
) {
  const { colors, text, glow } = claudeVariantOne;
  const background = context.createLinearGradient(0, 0, 0, stageHeight);
  background.addColorStop(0, colors[1]);
  background.addColorStop(0.23, colors[0]);
  background.addColorStop(0.75, colors[0]);
  background.addColorStop(1, colors[1]);
  context.fillStyle = background;
  context.fillRect(0, 0, stageWidth, stageHeight);

  const edgeGlow = context.createRadialGradient(
    820,
    stageHeight,
    0,
    820,
    stageHeight,
    660,
  );
  edgeGlow.addColorStop(0, glow);
  edgeGlow.addColorStop(1, `${glow}00`);
  context.fillStyle = edgeGlow;
  context.fillRect(0, 0, stageWidth, stageHeight);

  const inset = 42;
  const width = stageWidth - 2 * inset;
  const statusY = 42;
  const promptY = stageHeight - 164;

  context.fillStyle = colors[0];
  context.strokeStyle = colors[1];
  context.lineWidth = 2;
  context.beginPath();
  context.roundRect(inset, statusY, width, 92, 24);
  context.roundRect(inset, promptY, width, 116, 28);
  context.fill();
  context.stroke();

  context.fillStyle = text;
  context.beginPath();
  context.arc(79, statusY + 46, 8, 0, Math.PI * 2);
  context.fill();
  context.font = `${stageFont}, ui-monospace, monospace`;
  context.textBaseline = 'middle';
  context.fillStyle = colors[4];
  context.fillText(messages.scaffoldStatus, 106, statusY + 46, width - 102);
  context.fillText(messages.scaffoldPrompt, 78, promptY + 58, width - 72);
}
