import { useState } from 'react';
import styles from '../app/App.module.css';
import type { ViewerData } from '../app/DataContext';
import type { Language } from '../i18n/detect';
import type { Messages } from '../i18n/en';
import { selectSlides, type SlideDef, type ViewData } from '../slides/registry';
import { Stage } from '../stage/Stage';
import { getPalette } from '../theme/palettes';
import type { PlaybackSpeed } from './SpeedControl';
import type { Direction } from './gestures';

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
  const [index, setIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const view: ViewData = {
    ...data,
    stats: data.recap?.combined ?? null,
    speed,
  };
  const slides = selectSlides(definitions, view);
  const last = slides.length - 1;
  const activeIndex = Math.min(index, last);
  const slide = slides[activeIndex];
  if (!slide) return null;
  const palette = getPalette(
    data.recap?.agents[0]?.agent,
    slide.paletteVariant,
  );

  function move(direction: Direction) {
    setSelectedChoice(null);
    setIndex((current) =>
      Math.max(0, Math.min(last, Math.min(current, last) + direction)),
    );
  }

  return (
    <main className={styles.layout} style={{ '--palette-glow': palette.glow }}>
      <Stage
        messages={messages}
        onLanguageToggle={onLanguageToggle}
        onHideProjectsToggle={onHideProjectsToggle}
        slide={slide}
        slideProps={{
          data: view,
          locale: language,
          selectedChoice,
          t: (key) => messages[key],
        }}
        onSelectChoice={(choice) =>
          setSelectedChoice((current) =>
            slide.id === 'quiz' ? (current ?? choice) : choice,
          )
        }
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
