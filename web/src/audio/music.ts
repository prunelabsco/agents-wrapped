import { note, scheduleCue } from './cues';

export const beatMs = 60_000 / 118;

export interface MusicSlide {
  id: string;
  energy: number;
  cue?: 'impact' | 'riser';
}

export function musicSeed(year: number, id: string) {
  let seed = year;
  for (const character of id)
    seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
  return seed >>> 0;
}

const scale = [0, 3, 5, 7, 10, 12, 15];
const roots = [0, 3, 5, 7];
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);

export function scheduleBeat(
  output: AudioNode,
  slide: MusicSlide,
  seed: number,
  beat: number,
  when: number,
  speed: number,
) {
  if (!slide.energy) return;
  const beatLength = beatMs / 1000 / speed;
  const root =
    42 + (roots[(Math.floor(beat / 4) + (seed % 4)) % roots.length] ?? 0);
  const accent = slide.energy / 4;
  const measureBeat = beat % 4;
  if (measureBeat === 0 || measureBeat === 2) {
    note(output, when, beatLength * 0.7, 108, 36, 0.12 + accent * 0.22);
    note(
      output,
      when,
      beatLength * 0.9,
      hz(root),
      hz(root),
      0.13 * accent,
      'triangle',
    );
  }
  const degree = (Math.imul(seed ^ beat, 2654435761) >>> 0) % scale.length;
  const pitch = hz(root + 24 + (scale[degree] ?? 0));
  note(
    output,
    when,
    beatLength * 0.84,
    pitch,
    pitch,
    0.07 + accent * 0.07,
    'triangle',
  );
  if (slide.energy >= 3)
    note(
      output,
      when + beatLength * 0.47,
      beatLength * 0.48,
      pitch * 1.5,
      pitch * 1.5,
      0.055,
    );
}

export function createLiveMusic() {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.65;
  analyser.connect(context.destination);
  let bus: GainNode | undefined;
  let position: string | undefined;
  let speed = 1;
  let nextBeat = 0;

  function reset() {
    if (!bus) return;
    bus.disconnect();
    bus = undefined;
  }

  return {
    analyser,
    start: () => context.resume(),
    sync(
      slide: MusicSlide,
      year: number,
      elapsed: number,
      nextSpeed: number,
      paused: boolean,
    ) {
      const key = `${year}/${slide.id}`;
      if (paused || context.state !== 'running') {
        reset();
        position = undefined;
        return;
      }
      const newSlide = position !== key;
      if (!bus || newSlide || speed !== nextSpeed) {
        reset();
        bus = context.createGain();
        bus.gain.value = 0.42;
        bus.connect(analyser);
        position = key;
        speed = nextSpeed;
        nextBeat = Math.ceil(elapsed / beatMs);
        if (newSlide && elapsed < 160) {
          nextBeat = 0;
          scheduleCue(bus, slide.cue, context.currentTime, speed);
        }
      }
      nextBeat = Math.max(nextBeat, Math.floor(elapsed / beatMs));
      while ((nextBeat * beatMs - elapsed) / speed < 130) {
        const when =
          context.currentTime +
          Math.max(0.006, (nextBeat * beatMs - elapsed) / speed / 1000);
        scheduleBeat(
          bus,
          slide,
          musicSeed(year, slide.id),
          nextBeat++,
          when,
          speed,
        );
      }
    },
    stop() {
      reset();
      void context.close().catch(() => undefined);
    },
  };
}
