import { drawPromptBar } from '../../player/PromptBar';
import { drawStatusLine } from '../../player/StatusLine';
import { stageFont, type SceneContext } from '../renderer';

export function drawStoryFrame(
  context: SceneContext,
  time: number,
  frame: {
    draw: (context: SceneContext, time: number) => void;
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
    frame.draw(context, time);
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
  );
  drawPromptBar(context, frame.prompt, time, frame.reducedMotion);
}
