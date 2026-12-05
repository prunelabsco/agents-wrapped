import { scheduleSongBeat, scheduleSongCue } from './song';

export const bpm = 112;
export const beatMs = 60_000 / bpm;
export const songVolume = 0.9;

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

export const songSeed = (year: number) => musicSeed(year, 'song') % 16;

export function scheduleBeat(
  output: AudioNode,
  slide: MusicSlide,
  seed: number,
  beat: number,
  when: number,
  speed: number,
) {
  scheduleSongBeat(
    output,
    slide.energy,
    seed,
    beat,
    when,
    beatMs / 1000 / speed,
  );
}

export function scheduleCue(
  output: AudioNode,
  cue: MusicSlide['cue'],
  when: number,
  speed: number,
) {
  scheduleSongCue(output, cue, when, beatMs / 1000 / speed);
}

const lookaheadMs = 140;

export function createLiveMusic() {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.65;
  analyser.connect(context.destination);
  let bus: GainNode | undefined;
  let cueKey: string | undefined;
  let speed = 1;
  let nextBeat = 0;
  let previousTime = 0;

  function release() {
    const fadingBus = bus;
    if (!fadingBus) return;
    bus = undefined;
    fadingBus.gain.setTargetAtTime(0, context.currentTime, 0.04);
    setTimeout(() => fadingBus.disconnect(), 400);
  }

  return {
    analyser,
    start: () => context.resume(),
    sync(
      slide: MusicSlide,
      year: number,
      songTime: number,
      elapsed: number,
      nextSpeed: number,
      paused: boolean,
    ) {
      const rewound = songTime < previousTime;
      previousTime = songTime;
      if (rewound) {
        nextBeat = 0;
        cueKey = undefined;
      }
      if (paused || context.state !== 'running') {
        release();
        return;
      }
      if (!bus || speed !== nextSpeed || rewound) {
        release();
        bus = context.createGain();
        bus.gain.value = songVolume;
        bus.connect(analyser);
        speed = nextSpeed;
        nextBeat = Math.max(0, Math.ceil((songTime - 32 * speed) / beatMs));
      }

      const now = context.currentTime;
      const key = `${year}/${slide.id}`;
      if (cueKey !== key) {
        cueKey = key;
        if (elapsed < 160) scheduleCue(bus, slide.cue, now + 0.01, speed);
      }

      nextBeat = Math.max(nextBeat, Math.floor(songTime / beatMs));
      while ((nextBeat * beatMs - songTime) / speed < lookaheadMs) {
        const offset = (nextBeat * beatMs - songTime) / speed / 1000;
        scheduleBeat(
          bus,
          slide,
          songSeed(year),
          nextBeat++,
          now + Math.max(0.006, offset),
          speed,
        );
      }
    },
    stop() {
      bus?.disconnect();
      bus = undefined;
      void context.close().catch(() => undefined);
    },
  };
}
