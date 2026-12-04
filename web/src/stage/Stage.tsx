import { useEffect, useEffectEvent, useRef } from 'react';
import styles from '../app/App.module.css';
import type { Messages } from '../i18n/en';
import { bindGestures } from '../player/gestures';
import { A11yLayer } from './A11yLayer';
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
  draw: (context: SceneContext, time: number) => void;
}

export function Stage({
  messages,
  slide,
  paused,
  canGoPrevious,
  canGoNext,
  controls,
}: {
  messages: Messages;
  slide: StageSlide;
  paused: boolean;
  canGoPrevious: boolean;
  canGoNext: boolean;
  controls: Parameters<typeof bindGestures>[1];
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const readFrame = useEffectEvent(() => ({ slide, paused }));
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
    let slideId: string | undefined;
    let elapsed = 0;
    let previous: number | undefined;

    const tick = (now: number) => {
      const { slide: active, paused } = readFrame();
      if (active.id !== slideId) {
        slideId = active.id;
        elapsed = 0;
        previous = undefined;
      }
      if (!paused && previous !== undefined) elapsed += now - previous;
      previous = paused ? undefined : now;
      renderer.resize(target.clientWidth, window.devicePixelRatio);
      renderer.renderFrame(elapsed, active.draw);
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
