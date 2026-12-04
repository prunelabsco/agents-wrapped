import { useEffect, useEffectEvent, useRef } from 'react';
import styles from '../app/App.module.css';
import type { Messages } from '../i18n/en';
import { bindGestures } from '../player/gestures';
import { A11yLayer } from './A11yLayer';
import { drawStoryFrame } from './scene/bar';
import {
  createRenderer,
  stageFont,
  stageHeight,
  stageWidth,
  type SceneContext,
} from './renderer';

export interface StageSlide {
  id: string;
  a11y: string;
  status: string;
  draw: (context: SceneContext, time: number) => void;
}

export function Stage({
  messages,
  slide,
  paused,
  position,
  total,
  controls,
}: {
  messages: Messages;
  slide: StageSlide;
  paused: boolean;
  position: number;
  total: number;
  controls: Parameters<typeof bindGestures>[1];
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const canGoPrevious = position > 1;
  const canGoNext = position < total;
  const prompt = canGoNext ? messages.scaffoldPrompt : messages.completePrompt;
  const readFrame = useEffectEvent(() => ({
    slide,
    paused,
    position,
    total,
    prompt,
  }));
  const move = useEffectEvent(controls.move);
  const hold = useEffectEvent(controls.hold);
  const togglePause = useEffectEvent(controls.togglePause);

  useEffect(() => {
    if (stage.current)
      return bindGestures(stage.current, { move, hold, togglePause });
  }, []);

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const renderer = createRenderer(target);
    if (!renderer) return;

    void document.fonts.load(stageFont).catch(() => undefined);
    const format = new Intl.NumberFormat(
      document.documentElement.lang || 'en',
      { useGrouping: false },
    );
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let slideId: string | undefined;
    let elapsed = 0;
    let previous: number | undefined;

    const tick = (now: number) => {
      const { slide: active, paused, position, total, prompt } = readFrame();
      if (active.id !== slideId) {
        slideId = active.id;
        elapsed = 0;
        previous = undefined;
      }
      if (!paused && previous !== undefined) elapsed += now - previous;
      previous = paused ? undefined : now;
      renderer.resize(target.clientWidth, window.devicePixelRatio);
      renderer.renderFrame(elapsed, (context, time) => {
        drawStoryFrame(context, time, {
          draw: active.draw,
          status: active.status,
          prompt,
          position,
          total,
          format,
          reducedMotion: reducedMotion.matches,
        });
      });
      frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={stage}
      className={styles.stage}
      role="group"
      aria-label={messages.title}
      tabIndex={0}
    >
      <canvas
        ref={canvas}
        width={stageWidth}
        height={stageHeight}
        role="img"
        aria-label={slide.a11y}
      />
      <div className={styles.overlay}>
        <button
          type="button"
          className={styles.zone}
          data-direction="previous"
          aria-label={messages.previousSlide}
          aria-disabled={!canGoPrevious}
          tabIndex={canGoPrevious ? 0 : -1}
        />
        <button
          type="button"
          className={styles.zone}
          data-direction="next"
          aria-label={messages.nextSlide}
          aria-disabled={!canGoNext}
          tabIndex={canGoNext ? 0 : -1}
        />
      </div>
      <A11yLayer text={slide.a11y} className={styles.visuallyHidden} />
    </div>
  );
}
