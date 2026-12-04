import { useEffect, useRef } from 'react';
import type { Messages } from '../i18n/en';
import { drawScaffold, stageFont, stageHeight, stageWidth } from './renderer';

export function Stage({ messages }: { messages: Messages }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;

    drawScaffold(context, messages);
    let active = true;
    void document.fonts.load(stageFont).then(
      () => {
        if (active) drawScaffold(context, messages);
      },
      () => {
        // The first frame already uses the fallback font.
      },
    );

    return () => {
      active = false;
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
