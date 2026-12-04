import { drawPromptBar } from '../../player/PromptBar';
import { drawStatusLine } from '../../player/StatusLine';
import type { Palette } from '../../theme/palettes';
import { stageFont, type SceneContext, type SceneDraw } from '../renderer';

export function drawStoryFrame(
  context: SceneContext,
  time: number,
  frame: {
    draw: SceneDraw;
    palette: Palette;
    status: string;
    prompt: string;
    position: number;
    total: number;
    format: Intl.NumberFormat;
    reducedMotion: boolean;
  },
) {
  context.save();
  try {
    frame.draw(context, time, frame.palette);
  } finally {
    context.restore();
  }

  context.font = `${stageFont}, ui-monospace, monospace`;
  context.textBaseline = 'middle';
  drawStatusLine(
    context,
    frame.status,
    frame.position,
    frame.total,
    frame.format,
    frame.palette,
  );
  drawPromptBar(
    context,
    frame.prompt,
    time,
    frame.reducedMotion,
    frame.palette,
  );
}
