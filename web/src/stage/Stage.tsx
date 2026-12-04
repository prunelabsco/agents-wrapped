import type { AgentId } from '../../../src/shared/schema';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createEnergyReader, timedReaction } from '../audio/analyser';
import { createLiveMusic } from '../audio/music';
import styles from '../app/App.module.css';
import { ExportSheet } from '../export/ExportSheet';
import { downloadSummaryPng, downloadTradingCardPng } from '../export/png';
import { hasProjects } from '../slides/core/Projects';
import { summarySlide } from '../slides/core/Summary';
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
    <select
      className={styles.viewerButton}
      aria-label={label}
      value={filter.agent ?? 'combined'}
      onChange={(event) => {
        const option = filter.agents.find(
          (agent) => agent === event.currentTarget.value,
        );
        filter.select(option ?? null);
      }}
    >
      <option key="combined" value="combined">
        {messages.allAgents}
      </option>
      {filter.agents.map((agent) => (
        <option key={agent} value={agent}>
          {messages[agent]}
        </option>
      ))}
    </select>
  );
}

export function Stage({
  messages,
  autoPlay,
  onAutoPlayToggle,
  onAutoAdvance,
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
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ x: number; y: number }>(null);
  const isCard = slide.id === 'trading-cards';
  const music = useRef<ReturnType<typeof createLiveMusic>>(null);
  const energy = useRef<() => number>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [sound, setSound] = useState(false);
  const [soundError, setSoundError] = useState(false);
  useEffect(() => () => music.current?.stop(), []);

  async function toggleSound() {
    if (sound) {
      music.current?.stop();
      music.current = null;
      energy.current = null;
      setSound(false);
      return;
    }
    setSoundError(false);
    try {
      const playback = createLiveMusic();
      music.current = playback;
      energy.current = createEnergyReader(playback.analyser);
      await playback.start();
      setSound(true);
    } catch {
      music.current?.stop();
      music.current = null;
      energy.current = null;
      setSoundError(true);
    }
  }

  const [downloadState, setDownloadState] = useState<
    'idle' | 'pending' | 'error'
  >('idle');

  async function download() {
    setDownloadState('pending');
    try {
      await (isCard ? downloadTradingCardPng : downloadSummaryPng)(
        slideProps,
        palette,
      );
      setDownloadState('idle');
    } catch {
      setDownloadState('error');
    }
  }

  const canGoPrevious = position > 1;
  const canGoNext = position < total;
  const prompt = canGoNext ? messages.continuePrompt : messages.completePrompt;
  const a11y = slide.a11y(slideProps);
  const status = slide.status(slideProps);
  const { Overlay } = slide;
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
  const move = useEffectEvent(controls.move);
  const hold = useEffectEvent(controls.hold);
  const togglePause = useEffectEvent(controls.togglePause);

  useEffect(() => {
    const target = stage.current;
    if (!target) return;
    const unbind = bindGestures(target, { move, hold, togglePause });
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
      const delta =
        !paused && previous !== undefined
          ? (now - previous) * previousSpeed
          : 0;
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
      } else {
        elapsed += delta;
      }
      previous = paused ? undefined : now;
      previousSpeed = speed;
      music.current?.sync(
        active,
        slideProps.data.recap?.year ?? 0,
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
                  : slideProps,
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
        advanced = true;
        advance();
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
      {Overlay && <Overlay {...slideProps} onSelectChoice={onSelectChoice} />}
      <div className={styles.viewerControls} data-viewer-controls>
        {slideProps.data.recap ? (
          <button
            type="button"
            className={styles.viewerButton}
            aria-pressed={autoPlay}
            aria-label={messages.autoPlay}
            onClick={onAutoPlayToggle}
          >
            {autoPlay ? messages.pauseShort : messages.playShort}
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
          onClick={() => void toggleSound()}
        >
          {messages.sound}
        </button>
        {soundError ? (
          <p role="alert" className={styles.soundError}>
            {messages.soundError}
          </p>
        ) : null}
        {hasProjects(slideProps.data) ? (
          <button
            type="button"
            className={styles.viewerButton}
            aria-label={messages.hideProjects}
            aria-pressed={slideProps.data.hideProjects}
            onClick={onHideProjectsToggle}
          >
            {messages.projectAliasShort}
          </button>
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
      {exportOpen ? (
        <ExportSheet
          slide={slide.id}
          current={slideProps}
          hasSound={sound}
          onClose={() => setExportOpen(false)}
        />
      ) : null}
      {isCard || slide.id === summarySlide.id || (!canGoNext && agentFilter) ? (
        <div className={isCard ? styles.cardDownload : styles.summaryDownload}>
          {!canGoNext && agentFilter ? (
            <AgentSelect
              filter={agentFilter}
              messages={messages}
              label={messages.agentWrapped}
            />
          ) : null}
          {isCard || slide.id === summarySlide.id ? (
            <button
              type="button"
              className={styles.viewerButton}
              disabled={downloadState === 'pending'}
              onClick={() => void download()}
            >
              {downloadState === 'pending'
                ? messages.summaryDownloading
                : isCard
                  ? messages.cardsDownload
                  : messages.summaryDownload}
            </button>
          ) : null}
          {downloadState === 'error' ? (
            <p role="alert">{messages.summaryDownloadError}</p>
          ) : null}
        </div>
      ) : null}
      <A11yLayer text={a11y} className={styles.visuallyHidden} />
    </div>
  );
}
