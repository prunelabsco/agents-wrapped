import { useState } from 'react';
import type { Messages } from '../i18n/en';
import { Stage, type StageSlide } from '../stage/Stage';
import type { Direction } from './gestures';

export function Player({
  messages,
  slides,
}: {
  messages: Messages;
  slides: readonly StageSlide[];
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const last = slides.length - 1;
  const activeIndex = Math.min(index, last);
  const slide = slides[activeIndex];
  if (!slide) return null;

  function move(direction: Direction) {
    setIndex((current) =>
      Math.max(0, Math.min(last, Math.min(current, last) + direction)),
    );
  }

  return (
    <Stage
      messages={messages}
      slide={slide}
      paused={paused || held}
      canGoPrevious={activeIndex > 0}
      canGoNext={activeIndex < last}
      controls={{
        move,
        hold: setHeld,
        togglePause: () => setPaused((value) => !value),
      }}
    />
  );
}
