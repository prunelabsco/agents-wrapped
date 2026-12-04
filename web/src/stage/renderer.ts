import { getPalette, type Palette } from '../theme/palettes.js';
import { createGrain } from './scene/grain.js';
import { createAsciiShader, type ShaderFrame } from './shader/gl.js';

export const stageWidth = 1080;
export const stageHeight = 1920;
export const stageFont = '600 35px "JetBrains Mono Variable"';
export const stageTitleFont = '900 84px "Archivo Variable"';

type StageCanvas = HTMLCanvasElement | OffscreenCanvas;
export type SceneContext =
  CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type SceneDraw = (
  context: SceneContext,
  time: number,
  palette: Palette,
) => void;

export function createRenderer(canvas: StageCanvas) {
  const context = canvas.getContext('2d');
  if (!context) return;

  const createCanvas =
    'ownerDocument' in canvas
      ? () => canvas.ownerDocument.createElement('canvas')
      : () => new OffscreenCanvas(1, 1);
  const shader = createAsciiShader(createCanvas);
  const drawGrain = createGrain(context, createCanvas);

  function resize(cssWidth: number, pixelRatio = 1) {
    const width = Math.max(1, Math.round(cssWidth * Math.min(pixelRatio, 2)));
    const height = Math.max(1, Math.round((width * stageHeight) / stageWidth));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
  }

  const renderFrame = (
    time: number,
    draw: SceneDraw,
    frame: ShaderFrame & { palette?: Palette } = { mode: 0 },
  ) => {
    const { width, height } = canvas;
    if (!width || !height) return;
    const palette = frame.palette ?? getPalette();
    context.save();
    try {
      context.resetTransform();
      context.clearRect(0, 0, width, height);

      if (
        shader &&
        (shader.canvas.width !== width || shader.canvas.height !== height)
      ) {
        shader.canvas.width = width;
        shader.canvas.height = height;
      }
      const drawn = shader?.draw(width, height, time, frame, palette.colors);
      if (shader && drawn) context.drawImage(shader.canvas, 0, 0);

      context.setTransform(
        width / stageWidth,
        0,
        0,
        height / stageHeight,
        0,
        0,
      );
      if (!drawn) drawFallback(context, palette);
      drawGrain?.(stageWidth, stageHeight);
      context.beginPath();
      draw(context, time, palette);
    } finally {
      context.restore();
    }
  };

  return {
    resize,
    renderFrame,
    refreshShaderAtlas: () => shader?.refreshAtlas(),
    dispose: () => shader?.dispose(),
  };
}

function drawFallback(context: SceneContext, { colors, glow }: Palette) {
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
}
