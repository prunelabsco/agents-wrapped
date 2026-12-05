import type { AgentId } from '../../../src/shared/schema';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createEnergyReader, timedReaction } from '../audio/analyser';
import { createLiveMusic } from '../audio/music';
import styles from '../app/App.module.css';
import { ExportSheet, ViewerSelect } from '../export/ExportSheet';
import type { Messages } from '../i18n/en';
import { SpeedControl, type PlaybackSpeed } from '../player/SpeedControl';
import { bindGestures } from '../player/gestures';
import type { SlideDef, SlideProps } from '../slides/registry';
import type { Palette } from '../theme/palettes';
import { A11yLayer } from './A11yLayer';
import { drawStoryFrame } from './scene/bar';
import { glyphFont, glyphs } from './shader/atlas';
import type { ShaderMode } from './shader/gl';
import {
  createRenderer,
  stageFont,
  stageHeight,
  stageTitleFont,
  stageWidth,
} from './renderer';

interface AgentFilter {
  agents: AgentId[];
  agent: AgentId | null;
  select(agent: AgentId | null): void;
}

function AgentSelect({
  filter,
  messages,
  label,
}: {
  filter: AgentFilter;
  messages: Messages;
  label: string;
}) {
  return (
    <ViewerSelect
      label={label}
      value={filter.agent ?? 'combined'}
      options={[
        { value: 'combined', label: messages.allAgents },
        ...filter.agents.map((value) => ({ value, label: messages[value] })),
      ]}
      onChange={(value) =>
        filter.select(filter.agents.find((id) => id === value) ?? null)
      }
      compactLabel={
        filter.agent
          ? messages[filter.agent].split(' ')[0]
          : messages.agentsShort
      }
    />
  );
}

export function Stage({
  messages,
  autoPlay,
  onAutoPlayToggle,
  onAutoAdvance,
  onQuizTimeout,
  agentFilter,
  onLanguageToggle,
  onHideProjectsToggle,
  slide,
  slideProps,
  onSelectChoice,
  palette,
  paused,
  onSpeedChange,
  position,
  total,
  controls,
}: {
  messages: Messages;
  agentFilter?: AgentFilter;
  autoPlay: boolean;
  onAutoPlayToggle: () => void;
  onAutoAdvance: () => void;
  onQuizTimeout: () => void;
  onLanguageToggle: () => void;
  onHideProjectsToggle: () => void;
  slide: SlideDef;
  slideProps: SlideProps;
  onSelectChoice: (choice: number) => void;
  palette: Palette;
  paused: boolean;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  position: number;
  total: number;
  controls: Parameters<typeof bindGestures>[1];
}) {
  const {
    locale,
    data: { speed },
  } = slideProps;
  const shell = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ x: number; y: number }>(null);
  const music = useRef<ReturnType<typeof createLiveMusic>>(null);
  const energy = useRef<() => number>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [sound, setSound] = useState(false);
  const [soundError, setSoundError] = useState(false);
  const [started, setStarted] = useState(false);
  const muted = useRef(new URLSearchParams(location.search).has('mute'));
  const restart = useRef(false);
  useEffect(() => () => music.current?.stop(), []);

  function stopSound() {
    music.current?.stop();
    music.current = null;
    energy.current = null;
    setSound(false);
  }

  async function startSound() {
    if (music.current) return;
    setSoundError(false);
    let playback: ReturnType<typeof createLiveMusic> | null = null;
    try {
      playback = createLiveMusic();
      music.current = playback;
      energy.current = createEnergyReader(playback.analyser);
      await playback.start();
      if (music.current === playback) setSound(true);
    } catch {
      if (music.current !== playback) return;
      stopSound();
      setSoundError(true);
    }
  }

  const showStart =
    !started && position === 1 && Boolean(slideProps.data.recap);

  function begin(rewind: boolean) {
    if (started || !slideProps.data.recap) return;
    setStarted(true);
    if (rewind) {
      restart.current = true;
      stage.current?.focus({ preventScroll: true });
      if (!autoPlay) onAutoPlayToggle();
    }
    if (!muted.current) void startSound();
  }

  function toggleSound() {
    setStarted(true);
    muted.current = music.current !== null;
    if (muted.current) stopSound();
    else void startSound();
  }

  const onFirstKey = useEffectEvent((event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const target = event.target instanceof Element ? event.target : null;
    if (event.key === 'Enter') {
      if (
        !showStart ||
        target?.closest(
          'button, select, input, textarea, summary, a, [contenteditable]',
        )
      )
        return;
      event.preventDefault();
      begin(true);
    } else if (
      !target?.closest('[data-start], [data-sound]') &&
      event.key !== 'Tab'
    ) {
      begin(false);
    }
  });
  const onFirstPointer = useEffectEvent((event: PointerEvent) => {
    if (!event.isPrimary || event.button !== 0) return;
    if (
      event.type !==
      (event.pointerType === 'mouse' ? 'pointerdown' : 'pointerup')
    )
      return;
    if (
      event.target instanceof Element &&
      event.target.closest('[data-start], [data-sound]')
    )
      return;
    begin(false);
  });

  useEffect(() => {
    if (started) return;
    const listeners = new AbortController();
    const options = { signal: listeners.signal, capture: true };
    document.addEventListener('keydown', onFirstKey, options);
    document.addEventListener('pointerdown', onFirstPointer, options);
    document.addEventListener('pointerup', onFirstPointer, options);
    return () => listeners.abort();
  }, [started]);

  const canGoPrevious = position > 1;
  const canGoNext = position < total;
  const prompt = canGoNext ? messages.continuePrompt : messages.completePrompt;
  const a11y = slide.a11y(slideProps);
  const status = slide.status(slideProps);
  const { Overlay } = slide;
  const demo = new URLSearchParams(location.search).has('demo');
  const format = new Intl.NumberFormat(locale, { useGrouping: false });
  const readFrame = useEffectEvent(() => ({
    slide,
    slideProps,
    status,
    palette,
    paused: paused || exportOpen,
    autoPlay,
    speed,
    position,
    total,
    prompt,
    format,
  }));
  const advance = useEffectEvent(onAutoAdvance);
  const revealQuiz = useEffectEvent(onQuizTimeout);
  const move = useEffectEvent(controls.move);
  const hold = useEffectEvent(controls.hold);
  const togglePause = useEffectEvent(controls.togglePause);

  useEffect(() => {
    const target = stage.current;
    if (!target) return;
    const unbind = bindGestures(
      target,
      { move, hold, togglePause },
      shell.current ?? target,
    );
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    target.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerType !== 'mouse') return;
        const rect = target.getBoundingClientRect();
        pointer.current = {
          x: ((event.clientX - rect.left) / rect.width) * stageWidth,
          y: ((event.clientY - rect.top) / rect.height) * stageHeight,
        };
      },
      options,
    );
    target.addEventListener(
      'pointerleave',
      () => {
        pointer.current = null;
      },
      options,
    );
    return () => {
      listeners.abort();
      unbind?.();
    };
  }, []);

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const renderer = createRenderer(target);
    if (!renderer) return;

    void document.fonts.load(stageFont).catch(() => undefined);
    void document.fonts.load(stageTitleFont).catch(() => undefined);
    let activeRenderer = true;
    void document.fonts.load(glyphFont, glyphs).then(
      () => {
        if (activeRenderer) renderer.refreshShaderAtlas();
      },
      () => undefined,
    );
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let slideId: string | undefined;
    let storyId: string | undefined;
    let elapsed = 0;
    let revealedAt: number | undefined;
    let quizReadingTime = 0;
    let advanced = false;
    let storyTime = 0;
    let mode: ShaderMode | undefined;
    let fromMode: ShaderMode | undefined;
    let previous: number | undefined;
    let previousSpeed: PlaybackSpeed = 1;

    const tick = (now: number) => {
      const {
        slide: active,
        slideProps,
        status,
        palette,
        paused,
        autoPlay,
        speed,
        position,
        total,
        prompt,
        format,
      } = readFrame();
      // A new speed applies from this frame onward.
      const frameTime = !paused && previous !== undefined ? now - previous : 0;
      const delta = frameTime * previousSpeed;
      const story = slideProps.data.recap?.agents
        .map(({ agent }) => agent)
        .join('/');
      if (storyId !== story) {
        storyId = story;
        storyTime = 0;
        slideId = undefined;
      } else storyTime += delta;

      if (active.id !== slideId) {
        slideId = active.id;
        fromMode = mode;
        mode = active.shaderMode;
        elapsed = 0;
        advanced = false;
        revealedAt = undefined;
      } else {
        elapsed += delta;
      }
      if (restart.current) {
        restart.current = false;
        storyTime = 0;
        elapsed = 0;
        advanced = false;
      }
      const isQuiz = active.id === 'quiz';
      const quizAnswered =
        isQuiz &&
        (slideProps.selectedChoice != null || slideProps.quizTimedOut);
      if (!quizAnswered || revealedAt === undefined) quizReadingTime = 0;
      else quizReadingTime += frameTime;
      revealedAt = quizAnswered ? (revealedAt ?? now) : undefined;
      const revealTime =
        revealedAt === undefined ? undefined : now - revealedAt;
      previous = paused ? undefined : now;
      previousSpeed = speed;
      music.current?.sync(
        active,
        slideProps.data.recap?.year ?? 0,
        storyTime,
        elapsed,
        speed,
        paused,
      );
      renderer.resize(target.clientWidth, window.devicePixelRatio);
      const reduce = reducedMotion.matches;
      renderer.renderFrame(
        elapsed,
        (context, time, activePalette) => {
          drawStoryFrame(context, time, {
            draw: (context, time, palette) =>
              active.draw(
                { context, palette, reducedMotion: reduce },
                time,
                active.id === 'trading-cards' && pointer.current
                  ? { ...slideProps, pointer: pointer.current }
                  : { ...slideProps, revealTime },
              ),
            palette: activePalette,
            status,
            prompt,
            position,
            total,
            format,
            reducedMotion: reduce,
          });
        },
        {
          mode: mode ?? 0,
          fromMode,
          time: storyTime,
          reducedMotion: reduce,
          ...timedReaction(
            active,
            elapsed,
            reduce,
            paused ? undefined : energy.current?.(),
          ),
          palette,
        },
      );
      if (autoPlay && !paused && !advanced && elapsed >= active.duration) {
        if (isQuiz && !quizAnswered) revealQuiz();
        else if (!isQuiz || quizReadingTime >= 3000) {
          advanced = true;
          advance();
        }
      }
      frame = requestAnimationFrame(tick);
    };
    let frame = requestAnimationFrame(tick);

    return () => {
      activeRenderer = false;
      cancelAnimationFrame(frame);
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={shell} className={styles.playerShell}>
      <div
        ref={stage}
        className={styles.stage}
        role="group"
        aria-label={messages.title}
        data-slide={slide.id}
        tabIndex={0}
      >
        <canvas
          ref={canvas}
          width={stageWidth}
          height={stageHeight}
          role="img"
          aria-label={a11y}
        />
        <div className={styles.overlay}>
          <button
            type="button"
            className={styles.zone}
            data-direction="previous"
            aria-label={messages.previousSlide}
            aria-disabled={!canGoPrevious}
            aria-hidden="true"
            tabIndex={-1}
          />
          <button
            type="button"
            className={styles.zone}
            data-direction="next"
            aria-label={messages.nextSlide}
            aria-disabled={!canGoNext}
            aria-hidden="true"
            tabIndex={-1}
          />
        </div>
        {Overlay && <Overlay {...slideProps} onSelectChoice={onSelectChoice} />}
        {showStart ? (
          <button
            type="button"
            className={styles.startPrompt}
            data-start
            aria-label={messages.startPrompt}
            onClick={() => begin(true)}
          >
            {`> ${messages.startPrompt}`}
          </button>
        ) : null}
        <A11yLayer text={a11y} className={styles.visuallyHidden} />
      </div>
      <button
        type="button"
        aria-label={messages.previousSlide}
        data-direction="previous"
        disabled={!canGoPrevious}
        className={`${styles.viewerButton} ${styles.previous}`}
      >
        ‹
      </button>
      <button
        type="button"
        aria-label={messages.nextSlide}
        data-direction="next"
        disabled={!canGoNext}
        className={`${styles.viewerButton} ${styles.next}`}
      >
        ›
      </button>
      <div className={styles.viewerControls} data-viewer-controls>
        {slideProps.data.recap ? (
          <button
            type="button"
            className={styles.viewerButton}
            aria-pressed={autoPlay}
            aria-label={messages.autoPlay}
            onClick={onAutoPlayToggle}
          >
            <svg
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="currentColor"
              aria-hidden="true"
            >
              {autoPlay ? (
                <path d="M6 4h4v16H6zm8 0h4v16h-4z" />
              ) : (
                <path d="M7 4v16l13-8z" />
              )}
            </svg>
          </button>
        ) : null}
        <SpeedControl
          label={messages.playbackSpeed}
          speed={speed}
          onChange={onSpeedChange}
        />
        <button
          type="button"
          className={styles.viewerButton}
          aria-label={messages.switchLanguage}
          onClick={onLanguageToggle}
        >
          {messages.targetLanguage}
        </button>
        <button
          type="button"
          className={styles.viewerButton}
          aria-pressed={sound}
          aria-label={messages.sound}
          data-sound
          onClick={toggleSound}
        >
          <svg
            viewBox="0 0 24 24"
            width="19"
            height="19"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 9h4l5-4v14l-5-4H3z" />
            {sound ? (
              <path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />
            ) : (
              <path d="m16 10 5 5m0-5-5 5" />
            )}
          </svg>
        </button>
        {soundError ? (
          <p role="alert" className={styles.soundError}>
            {messages.soundError}
          </p>
        ) : null}
        {agentFilter ? (
          <AgentSelect
            filter={agentFilter}
            messages={messages}
            label={messages.agentFilter}
          />
        ) : null}
        {slideProps.data.recap ? (
          <button
            type="button"
            className={styles.viewerButton}
            onClick={() => setExportOpen(true)}
          >
            {messages.exportTitle}
          </button>
        ) : null}
      </div>
      {demo ? (
        <span className={styles.demoLabel}>{messages.demoData}</span>
      ) : null}
      {exportOpen ? (
        <ExportSheet
          slide={slide.id}
          current={slideProps}
          hasSound={sound}
          onHideProjectsToggle={onHideProjectsToggle}
          onClose={() => setExportOpen(false)}
        />
      ) : null}
    </div>
  );
}
