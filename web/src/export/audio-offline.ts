import {
  beatMs,
  scheduleBeat,
  scheduleCue,
  songSeed,
  songVolume,
} from '../audio/music';
import { makeTimeline, type ExportRequest } from './frames';

export const audioSampleRate = 48000;
const schedulingWindowMs = 4000;

export async function renderSoundtrack(request: ExportRequest, limit?: number) {
  const { scenes, duration } = makeTimeline(request);
  const length = Math.min(duration, limit ?? Infinity);
  const context = new OfflineAudioContext(
    1,
    Math.max(1, Math.ceil((length / 1000) * audioSampleRate)),
    audioSampleRate,
  );
  const speed = request.data.speed;
  const beatLength = beatMs / speed;
  const seed = songSeed(request.data.recap?.year ?? 0);
  const bus = context.createGain();
  bus.gain.value = songVolume;
  bus.connect(context.destination);
  bus.gain.setValueAtTime(songVolume, Math.max(0, length - 400) / 1000);
  bus.gain.linearRampToValueAtTime(0, length / 1000);

  let beat = 0;
  let sceneIndex = 0;
  let cueIndex = 0;
  function scheduleUntil(end: number) {
    for (; beat * beatLength < end; beat++) {
      const elapsed = beat * beatLength;
      let next = scenes[sceneIndex + 1];
      while (next && elapsed >= next.start) {
        sceneIndex++;
        next = scenes[sceneIndex + 1];
      }
      const scene = scenes[sceneIndex];
      if (!scene) break;
      scheduleBeat(bus, scene.slide, seed, beat, elapsed / 1000, speed);
    }
    let scene = scenes[cueIndex];
    while (scene && scene.start < end) {
      scheduleCue(bus, scene.slide.cue, scene.start / 1000, speed);
      scene = scenes[++cueIndex];
    }
  }

  scheduleUntil(Math.min(schedulingWindowMs, length));
  // Keep distant notes out of the audio graph without resetting the mix or clock.
  const scheduling: Promise<void>[] = [];
  for (
    let start = schedulingWindowMs;
    start < length;
    start += schedulingWindowMs
  ) {
    scheduling.push(
      context.suspend(start / 1000).then(() => {
        scheduleUntil(Math.min(start + schedulingWindowMs, length));
        return context.resume();
      }),
    );
  }
  const [audio] = await Promise.all([context.startRendering(), ...scheduling]);
  return audio;
}

export function soundtrackEnergy(
  samples: Float32Array | undefined,
  timeMs: number,
) {
  if (!samples) return;
  const end = Math.min(
    samples.length,
    Math.floor((timeMs * audioSampleRate) / 1000),
  );
  let sum = 0;
  const start = Math.max(0, end - 1800);
  for (let index = start; index < end; index += 8)
    sum += (samples[index] ?? 0) ** 2;
  return Math.min(1, Math.sqrt(sum / Math.max(1, (end - start) / 8)) * 8);
}
