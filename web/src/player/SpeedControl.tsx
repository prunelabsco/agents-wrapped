import { useId } from 'react';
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
  const name = useId();

  return (
    <div className={styles.speedControl} role="radiogroup" aria-label={label}>
      {speeds.map((value) => (
        <label key={value} className={styles.speedOption}>
          <input
            className={styles.visuallyHidden}
            type="radio"
            name={name}
            checked={speed === value}
            onChange={() => onChange(value)}
          />
          {`${value}×`}
        </label>
      ))}
    </div>
  );
}
