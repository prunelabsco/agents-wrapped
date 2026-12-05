import type { JSX } from 'react/jsx-runtime';
import type { WrappedData, YearStats } from '../../../src/shared/schema';
import type { Language } from '../i18n/detect';
import type { Messages } from '../i18n/en';
import type { PlaybackSpeed } from '../player/SpeedControl';
import type { SceneContext } from '../stage/renderer';
import type { ShaderMode } from '../stage/shader/gl';
import type { Palette, PaletteVariant } from '../theme/palettes';
import { coverSlide } from './core/Cover';
import { introSlide } from './core/Intro';
import { firstPromptSlide } from './core/FirstPrompt';
import { daysSlide } from './core/Days';
import { quizSlide } from './core/Quiz';
import { hoursSlide } from './core/Hours';
import { wordsSlide } from './core/Words';
import { modelTeaseSlide } from './core/ModelTease';
import { modelSlide } from './core/Model';
import { projectsSlide } from './core/Projects';
import { chatSlide } from './core/Chat';
import { skillsSlide } from './core/Skills';
import { toolsSlide } from './core/Tools';
import { useCasesSlide } from './core/UseCases';
import { languagesSlide } from './core/Languages';
import { clockSlide } from './core/Clock';
import { bigDaySlide } from './core/BigDay';
import { receiptsSlide } from './core/Receipts';
import { valueSlide } from './core/Value';
import { topPercentSlide } from './core/TopPercent';
import { personaTeaseSlide } from './core/PersonaTease';
import { personaSlide } from './core/Persona';
import { lineupSlide } from './multi/Lineup';
import { headToHeadSlide } from './multi/HeadToHead';
import { comboSlide } from './multi/Combo';
import { agentTwinSlide } from './new/AgentTwin';
import { tradingCardsSlide } from './new/TradingCards';
import { timeMachineSlide } from './new/TimeMachine';
import { summarySlide } from './core/Summary';
import { codingPlaceSlide } from './new/CodingPlace';
import { devAgeSlide } from './new/DevAge';

export interface ViewData {
  recap: WrappedData | null;
  stats: YearStats | null;
  hideProjects: boolean;
  speed: PlaybackSpeed;
}

export interface SlideProps {
  data: ViewData;
  locale: Language;
  pointer?: { x: number; y: number };
  selectedChoice?: number | null;
  revealTime?: number;
  quizTimedOut?: boolean;
  showQuizResult?: boolean;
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
  Overlay?: (
    props: SlideProps & { onSelectChoice: (choice: number) => void },
  ) => JSX.Element | null;
}

export const slideRegistry = [
  coverSlide,
  introSlide,
  firstPromptSlide,
  daysSlide,
  quizSlide,
  hoursSlide,
  wordsSlide,
  modelTeaseSlide,
  modelSlide,
  projectsSlide,
  chatSlide,
  skillsSlide,
  toolsSlide,
  useCasesSlide,
  languagesSlide,
  clockSlide,
  bigDaySlide,
  receiptsSlide,
  valueSlide,
  topPercentSlide,
  personaTeaseSlide,
  personaSlide,
  codingPlaceSlide,
  devAgeSlide,
  timeMachineSlide,
  agentTwinSlide,
  tradingCardsSlide,
  lineupSlide,
  headToHeadSlide,
  comboSlide,
  summarySlide,
] as const;

export function selectSlides(slides: readonly SlideDef[], data: ViewData) {
  return slides.filter(({ when }) => when?.(data) ?? true);
}
