import styles from '../app/App.module.css';

const speeds = [0.75, 1, 1.5] as const;
export type PlaybackSpeed = (typeof speeds)[number];

export function SpeedControl({
  label,
  speed,
  onChange,
}: {
  label: string;
  speed: PlaybackSpeed;
  onChange: (speed: PlaybackSpeed) => void;
}) {
  const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length] ?? 1;
  return (
    <button
      type="button"
      className={styles.viewerButton}
      aria-label={`${label}: ${speed}×`}
      onClick={() => onChange(next)}
    >
      {`${speed}×`}
    </button>
  );
}
