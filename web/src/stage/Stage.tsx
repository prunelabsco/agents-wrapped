import { useEffect, useRef } from 'react';
import type { Messages } from '../i18n/en';
import {
  createRenderer,
  drawScaffold,
  stageFont,
  stageHeight,
  stageWidth,
  type SceneContext,
} from './renderer';

export function Stage({ messages }: { messages: Messages }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const renderer = createRenderer(target);
    if (!renderer) return;

    void document.fonts.load(stageFont).catch(() => undefined);
    const draw = (context: SceneContext) => drawScaffold(context, messages);
    let start: number | undefined;

    const tick = (now: number) => {
      start ??= now;
      renderer.resize(target.clientWidth, window.devicePixelRatio);
      renderer.renderFrame(now - start, draw);
      frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      renderer.dispose();
    };
  }, [messages]);

  return (
    <canvas
      ref={canvas}
      width={stageWidth}
      height={stageHeight}
      role="img"
      aria-label={`${messages.scaffoldStatus}. ${messages.scaffoldPrompt}`}
    />
  );
}
