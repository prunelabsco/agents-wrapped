import { useState } from 'react';
import type { AgentId, WrappedData } from '../../../src/shared/schema';
import styles from '../app/App.module.css';
import type { ViewerData } from '../app/DataContext';
import type { Language } from '../i18n/detect';
import type { Messages } from '../i18n/en';
import { selectSlides, type SlideDef, type ViewData } from '../slides/registry';
import { Stage } from '../stage/Stage';
import { getPalette } from '../theme/palettes';
import type { PlaybackSpeed } from './SpeedControl';
import type { Direction } from './gestures';

function recapForAgent(recap: WrappedData | null, agent: AgentId | null) {
  if (!recap || !agent) return recap;
  const stats = recap.perAgent[agent];
  const summary = recap.agents.find((entry) => entry.agent === agent);
  if (!stats || !summary) return recap;

  return {
    ...recap,
    agents: [summary],
    combined: stats,
    perAgent: { [agent]: stats },
    multiAgent: undefined,
    claudeChat: agent === 'claude' ? recap.claudeChat : undefined,
    diagnostics: { ...recap.diagnostics, partial: summary.partial ?? false },
  };
}

export function Player({
  messages,
  language,
  onLanguageToggle,
  onHideProjectsToggle,
  definitions,
  data,
}: {
  messages: Messages;
  language: Language;
  onLanguageToggle: () => void;
  onHideProjectsToggle: () => void;
  definitions: readonly SlideDef[];
  data: ViewerData;
}) {
  const [agent, setAgent] = useState<AgentId | null>(null);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | 'timeout' | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const recap = recapForAgent(data.recap, agent);
  const view: ViewData = {
    ...data,
    recap,
    stats: recap?.combined ?? null,
    speed,
  };
  const slides = selectSlides(definitions, view);
  const last = slides.length - 1;
  const activeIndex = Math.min(index, last);
  const slide = slides[activeIndex];
  if (!slide) return null;
  const palette = getPalette(recap?.agents[0]?.agent, slide.paletteVariant);

  function selectAgent(next: AgentId | null) {
    setAgent(next);
    setIndex(0);
    setChoice(null);
    setPaused(false);
    setHeld(false);
  }

  function toggleAutoPlay() {
    if (!autoPlay && activeIndex === last) {
      setIndex(0);
      setChoice(null);
    }
    if (!autoPlay) setPaused(false);
    setAutoPlay(!autoPlay);
  }

  function advance() {
    if (activeIndex < last) move(1);
    else setAutoPlay(false);
  }

  const agents = data.recap?.agents.map(({ agent }) => agent) ?? [];

  function move(direction: Direction) {
    setChoice(null);
    setIndex((current) =>
      Math.max(0, Math.min(last, Math.min(current, last) + direction)),
    );
  }

  return (
    <main className={styles.layout} style={{ '--palette-glow': palette.glow }}>
      <Stage
        messages={messages}
        agentFilter={
          agents.length > 1 ? { agents, agent, select: selectAgent } : undefined
        }
        onLanguageToggle={onLanguageToggle}
        onHideProjectsToggle={onHideProjectsToggle}
        slide={slide}
        slideProps={{
          data: view,
          locale: language,
          selectedChoice: typeof choice === 'number' ? choice : null,
          quizTimedOut: choice === 'timeout',
          t: (key) => messages[key],
        }}
        onSelectChoice={(choice) => {
          if (slide.id !== 'quiz') setAutoPlay(false);
          setChoice((current) =>
            slide.id === 'quiz' ? (current ?? choice) : choice,
          );
        }}
        onQuizTimeout={() => setChoice((current) => current ?? 'timeout')}
        autoPlay={autoPlay}
        onAutoPlayToggle={toggleAutoPlay}
        onAutoAdvance={advance}
        palette={palette}
        paused={paused || held}
        onSpeedChange={setSpeed}
        position={activeIndex + 1}
        total={slides.length}
        controls={{
          move,
          hold: setHeld,
          togglePause: () => setPaused((value) => !value),
        }}
      />
    </main>
  );
}
