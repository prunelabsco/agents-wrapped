export type Direction = -1 | 1;

const holdDelay = 250;
const tapSlop = 12;

function getZone(target: EventTarget | null) {
  return target instanceof HTMLButtonElement &&
    target.hasAttribute('data-direction')
    ? target
    : null;
}

export function bindGestures(
  stage: HTMLDivElement,
  controls: {
    move: (direction: Direction) => void;
    hold: (held: boolean) => void;
    togglePause: () => void;
  },
  hitArea = stage,
) {
  const doc = stage.ownerDocument;
  const win = doc.defaultView;
  if (!win) return;

  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let press: { id: number; x: number; y: number; timer: number } | undefined;
  let suppressClick = false;

  const finishPress = () => {
    if (!press) return;
    win.clearTimeout(press.timer);
    press = undefined;
    controls.hold(false);
  };

  hitArea.addEventListener(
    'pointerdown',
    (event) => {
      const zone = getZone(event.target);
      if (!zone || press || !event.isPrimary || event.button !== 0) return;

      event.preventDefault();
      stage.focus({ preventScroll: true });
      suppressClick = false;
      const timer = win.setTimeout(() => {
        suppressClick = true;
        controls.hold(true);
      }, holdDelay);
      press = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        timer,
      };
      zone.setPointerCapture(event.pointerId);
    },
    options,
  );

  hitArea.addEventListener(
    'pointermove',
    (event) => {
      if (press?.id !== event.pointerId) return;
      if (
        Math.hypot(event.clientX - press.x, event.clientY - press.y) < tapSlop
      )
        return;
      suppressClick = true;
      finishPress();
    },
    options,
  );

  for (const type of [
    'pointerup',
    'pointercancel',
    'lostpointercapture',
  ] as const) {
    hitArea.addEventListener(
      type,
      (event) => {
        if (press?.id !== event.pointerId) return;
        if (type !== 'pointerup') suppressClick = true;
        finishPress();
      },
      options,
    );
  }

  hitArea.addEventListener(
    'click',
    (event) => {
      const zone = getZone(event.target);
      if (!zone || zone.getAttribute('aria-disabled') === 'true') return;
      if (suppressClick && event.detail > 0) return;
      controls.move(zone.dataset.direction === 'previous' ? -1 : 1);
    },
    options,
  );

  doc.addEventListener(
    'keydown',
    (event) => {
      const target = event.target;
      const zone = getZone(target);
      const choice =
        target instanceof HTMLButtonElement &&
        target.hasAttribute('data-slide-choice') &&
        stage.contains(target);
      if (
        target !== doc.body &&
        target !== stage &&
        !choice &&
        !(zone && hitArea.contains(zone))
      )
        return;
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      )
        return;

      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        if (!event.repeat) {
          if (choice) stage.focus({ preventScroll: true });
          controls.move(event.key === 'ArrowLeft' ? -1 : 1);
        }
      } else if (event.code === 'Space' && !zone && !choice) {
        event.preventDefault();
        if (!event.repeat) controls.togglePause();
      }
    },
    options,
  );

  win.addEventListener(
    'blur',
    () => {
      suppressClick = true;
      finishPress();
    },
    options,
  );

  return () => {
    listeners.abort();
    finishPress();
  };
}
