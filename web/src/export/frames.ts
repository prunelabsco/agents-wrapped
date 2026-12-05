import { timedReaction } from '../audio/analyser';
import type { Language } from '../i18n/detect';
import { en } from '../i18n/en';
import { id } from '../i18n/id';
import { projectAlias } from '../privacy/alias';
import { summarySlide } from '../slides/core/Summary';
import { drawTradingCard, tradingCardsSlide } from '../slides/new/TradingCards';
import {
  selectSlides,
  slideRegistry,
  type SlideDef,
  type SlideProps,
  type ViewData,
} from '../slides/registry';
import { createRenderer, stageHeight, stageWidth } from '../stage/renderer';
import { drawStoryFrame } from '../stage/scene/bar';
import { getPalette } from '../theme/palettes';

export type Preset = 'story' | 'slide' | 'gif' | 'card';

const storyHighlights = new Set([
  'cover',
  'first-prompt',
  'days',
  'quiz',
  'hours',
  'model',
  'projects',
  'persona',
  'lineup',
  'summary',
]);
// Allow for the final video frame and AAC padding within the 60-second limit.
const storyDurationLimit = 59_950;

export interface ExportRequest {
  preset: Preset;
  data: ViewData;
  locale: Language;
  activeSlide: string;
  selectedChoice?: number | null;
  reducedMotion: boolean;
  sound: boolean;
}

export function exportData(
  data: ViewData,
  hideProjects: boolean,
  locale: Language,
): ViewData {
  if (!hideProjects || !data.stats) return { ...data, hideProjects };
  const messages = locale === 'id' ? id : en;
  const anonymize = (stats: NonNullable<ViewData['stats']>) => ({
    ...stats,
    firstPrompt: stats.firstPrompt && {
      ...stats.firstPrompt,
      text: messages.firstPromptHidden,
    },
    projects: stats.projects.map((row, index) => ({
      ...row,
      key: projectAlias(index),
      label: projectAlias(index),
    })),
  });
  const stats = anonymize(data.stats);
  return {
    ...data,
    hideProjects,
    stats,
    recap: data.recap && {
      ...data.recap,
      combined: stats,
      perAgent: Object.fromEntries(
        Object.entries(data.recap.perAgent).map(([agent, agentStats]) => [
          agent,
          anonymize(agentStats),
        ]),
      ),
      diagnostics: { ...data.recap.diagnostics, notes: [] },
    },
  };
}

export function makeTimeline(request: ExportRequest) {
  const eligible = selectSlides(slideRegistry, request.data);
  const active = eligible.find(({ id }) => id === request.activeSlide);
  const card =
    request.activeSlide === tradingCardsSlide.id
      ? tradingCardsSlide
      : summarySlide;
  const selected =
    request.preset === 'card'
      ? [card]
      : request.preset === 'story'
        ? eligible.filter(
            ({ id }) =>
              storyHighlights.has(id) &&
              (id !== 'first-prompt' || !request.data.hideProjects),
          )
        : active
          ? [active]
          : [];
  const scenesWithDurations = selected.map((slide) => {
    if (request.preset !== 'story' || slide.id !== 'first-prompt')
      return { slide, duration: slide.duration };
    const prompt = request.data.stats?.firstPrompt?.text.trim() ?? '';
    const length = [...prompt.replace(/\s+/gu, ' ')].length;
    return { slide, duration: Math.min(6000, 2500 + 16 * length) };
  });
  const totalSlideTime = scenesWithDurations.reduce(
    (sum, scene) => sum + scene.duration,
    0,
  );
  const speed =
    request.preset === 'story'
      ? Math.max(request.data.speed, totalSlideTime / storyDurationLimit)
      : request.data.speed;
  let duration = 0;
  const scenes = scenesWithDurations.map(
    ({ slide, duration: sceneTime }, index) => {
      const start = duration;
      const sceneDuration = sceneTime / speed;
      duration +=
        request.preset === 'gif'
          ? Math.min(6000, sceneDuration)
          : sceneDuration;
      return { slide, start, index };
    },
  );
  return { scenes, duration, speed };
}

export type ExportCanvas = HTMLCanvasElement | OffscreenCanvas;

export function createExportFrames(
  canvas: ExportCanvas,
  request: ExportRequest,
) {
  const { scenes, duration, speed } = makeTimeline(request);
  const renderer = createRenderer(canvas);
  if (!renderer || !scenes.length) throw new Error('Export has no frames');
  renderer.resize(request.preset === 'gif' ? 540 : stageWidth);
  const { locale, data, reducedMotion, activeSlide, selectedChoice, preset } =
    request;
  const messages = locale === 'id' ? id : en;
  const format = new Intl.NumberFormat(locale, { useGrouping: false });
  const props: SlideProps = { data, locale, t: (key) => messages[key] };
  const shaderPalette = (slide: SlideDef) =>
    getPalette(data.recap?.agents[0]?.agent, slide.paletteVariant);
  const draw = (elapsed: number, audioEnergy?: number) => {
    const scene = scenes.findLast(({ start }) => elapsed >= start) ?? scenes[0];
    if (!scene) return;
    const { slide, index, start } = scene;
    const time = (elapsed - start) * speed;
    const selection = slide.id === activeSlide ? selectedChoice : undefined;
    const slideProps = {
      ...props,
      selectedChoice: selection,
      showQuizResult: preset === 'story' && slide.id === 'quiz',
    };
    const palette = shaderPalette(slide);
    renderer.renderFrame(
      time,
      (context, time) => {
        if (preset === 'card') {
          const cardContext = { context, palette, reducedMotion: true };
          if (slide.id === tradingCardsSlide.id)
            drawTradingCard(
              cardContext,
              time,
              slideProps,
              (stageHeight - 1092) / 2,
            );
          else slide.draw(cardContext, slide.duration, slideProps);
          return;
        }
        drawStoryFrame(context, time, {
          draw: (context, time) =>
            slide.draw({ context, palette, reducedMotion }, time, slideProps),
          palette,
          status: slide.status(slideProps),
          prompt:
            index + 1 < scenes.length
              ? messages.continuePrompt
              : messages.completePrompt,
          position: index + 1,
          total: scenes.length,
          format,
          reducedMotion,
        });
      },
      {
        mode: slide.shaderMode,
        fromMode: scenes[index - 1]?.slide.shaderMode,
        time: elapsed * speed,
        reducedMotion,
        ...timedReaction(slide, time, reducedMotion, audioEnergy),
        palette,
      },
    );
  };
  return { draw, duration, dispose: renderer.dispose };
}

export function canvasBlob(
  canvas: ExportCanvas,
  type = 'image/png',
): Promise<Blob> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type });
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error('Canvas encoding failed')),
      type,
    ),
  );
}

export async function previewFrames(
  canvas: ExportCanvas,
  request: ExportRequest,
) {
  const frames = createExportFrames(canvas, request);
  try {
    frames.draw(0);
    const first = await canvasBlob(canvas);
    if (request.preset === 'card') return [first];
    frames.draw(Math.max(0, frames.duration - 35));
    const last = await canvasBlob(canvas);
    return [first, last];
  } finally {
    frames.dispose();
  }
}
