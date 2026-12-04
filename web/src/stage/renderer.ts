import type { Messages } from '../i18n/en.js';
import { claudeVariantOne } from '../theme/palettes.js';

export const stageWidth = 1080;
export const stageHeight = 1920;
export const stageFont = '600 35px "JetBrains Mono Variable"';

type StageCanvas = HTMLCanvasElement | OffscreenCanvas;
export type SceneContext =
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Draw = (context: SceneContext, time: number) => void;

export function createRenderer(canvas: StageCanvas) {
  const context = canvas.getContext('2d');
  if (!context) return;

  const background =
    'ownerDocument' in canvas
      ? canvas.ownerDocument.createElement('canvas')
      : new OffscreenCanvas(1, 1);
  const options = { alpha: false, antialias: false };
  const candidate =
    background.getContext('webgl2', options) ??
    background.getContext('webgl', options);
  const gl = candidate && 'clearColor' in candidate ? candidate : null;
  const baseColor = claudeVariantOne.colors[0];
  const rgb = Number.parseInt(baseColor.slice(1), 16);

  function resize(cssWidth: number, pixelRatio = 1) {
    const width = Math.max(1, Math.round(cssWidth * Math.min(pixelRatio, 2)));
    const height = Math.max(1, Math.round((width * stageHeight) / stageWidth));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
  }

  const renderFrame = (time: number, draw: Draw) => {
    const { width, height } = canvas;
    context.save();
    try {
      context.resetTransform();
      context.clearRect(0, 0, width, height);

      if (gl && !gl.isContextLost()) {
        if (background.width !== width || background.height !== height) {
          background.width = width;
          background.height = height;
        }
        gl.viewport(0, 0, width, height);
        gl.clearColor(
          (rgb >> 16) / 255,
          ((rgb >> 8) & 255) / 255,
          (rgb & 255) / 255,
          1,
        );
        gl.clear(gl.COLOR_BUFFER_BIT);
        context.drawImage(background, 0, 0);
      } else {
        context.fillStyle = baseColor;
        context.fillRect(0, 0, width, height);
      }

      context.setTransform(
        width / stageWidth,
        0,
        0,
        height / stageHeight,
        0,
        0,
      );
      context.beginPath();
      draw(context, time);
    } finally {
      context.restore();
    }
  };

  return {
    resize,
    renderFrame,
    dispose: () => gl?.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}

export function drawScaffold(context: SceneContext, messages: Messages) {
  const { colors, text, glow } = claudeVariantOne;
  const background = context.createLinearGradient(0, 0, 0, stageHeight);
  background.addColorStop(0, colors[1]);
  background.addColorStop(0.23, `${colors[1]}00`);
  background.addColorStop(0.75, `${colors[1]}00`);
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
