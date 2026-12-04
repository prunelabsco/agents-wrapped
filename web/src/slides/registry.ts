import type { JSX } from 'react/jsx-runtime';
import type { WrappedData, YearStats } from '../../../src/shared/schema';
import type { Language } from '../i18n/detect';
import type { Messages } from '../i18n/en';
import type { PlaybackSpeed } from '../player/SpeedControl';
import type { SceneContext } from '../stage/renderer';
import type { ShaderMode } from '../stage/shader/gl';
import type { Palette, PaletteVariant } from '../theme/palettes';

export interface ViewData {
  recap: WrappedData | null;
  stats: YearStats | null;
  hideProjects: boolean;
  speed: PlaybackSpeed;
}

export interface SlideProps {
  data: ViewData;
  locale: Language;
  t: (key: keyof Messages) => string;
}

export interface SceneCtx {
  context: SceneContext;
  palette: Palette;
  reducedMotion: boolean;
}

export interface SlideDef {
  id: string;
  when?: (data: ViewData) => boolean;
  duration: number;
  shaderMode: ShaderMode;
  paletteVariant: PaletteVariant;
  energy: 0 | 1 | 2 | 3 | 4;
  cue?: 'riser' | 'impact';
  interactive?: boolean;
  draw: (scene: SceneCtx, time: number, props: SlideProps) => void;
  a11y: (props: SlideProps) => string;
  status: (props: SlideProps) => string;
  Overlay?: (props: SlideProps) => JSX.Element | null;
}

export const slideRegistry = [
  {
    id: 'scaffold',
    duration: 5000,
    shaderMode: 0,
    paletteVariant: 0,
    energy: 0,
    draw: () => {},
    a11y: ({ t }) => `${t('scaffoldStatus')}. ${t('completePrompt')}`,
    status: ({ t }) => t('scaffoldStatus'),
  },
] as const satisfies readonly SlideDef[];

export function selectSlides(slides: readonly SlideDef[], data: ViewData) {
  return slides.filter(({ when }) => when?.(data) ?? true);
}
