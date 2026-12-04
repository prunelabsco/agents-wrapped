import { useState } from 'react';
import type { AgentId } from '../../../src/shared/schema';
import styles from '../app/App.module.css';
import type { Messages } from '../i18n/en';
import { Stage, type StageSlide } from '../stage/Stage';
import { getPalette } from '../theme/palettes';
import type { Direction } from './gestures';

export function Player({
  messages,
  slides,
  agent,
}: {
  messages: Messages;
  slides: readonly StageSlide[];
  agent?: AgentId;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const last = slides.length - 1;
  const activeIndex = Math.min(index, last);
  const slide = slides[activeIndex];
  if (!slide) return null;
  const palette = getPalette(agent, slide.paletteVariant);

  function move(direction: Direction) {
    setIndex((current) =>
      Math.max(0, Math.min(last, Math.min(current, last) + direction)),
    );
  }

  return (
    <main className={styles.layout} style={{ '--palette-glow': palette.glow }}>
      <Stage
        messages={messages}
        slide={slide}
        palette={palette}
        paused={paused || held}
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
