import { scheduleCue } from '../audio/cues';
import { beatMs, musicSeed, scheduleBeat } from '../audio/music';
import { makeTimeline, type ExportRequest } from './frames';

export const audioSampleRate = 48000;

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
  const seed = musicSeed(request.data.recap?.year ?? 0, 'story');
  const music = context.createGain();
  const cues = context.createGain();
  music.connect(context.destination);
  cues.connect(context.destination);
  music.gain.value = 0.42;
  cues.gain.value = 0.24;
  const fade = Math.min(0.06, length / 1000);
  music.gain.setValueAtTime(0.42, length / 1000 - fade);
  music.gain.linearRampToValueAtTime(0, length / 1000);

  let sceneIndex = 0;
  let energy = scenes[0]?.slide.energy ?? 0;
  for (let beat = 0; beat * beatLength < length; beat++) {
    const elapsed = beat * beatLength;
    let next = scenes[sceneIndex + 1];
    while (next && elapsed >= next.start) {
      sceneIndex++;
      next = scenes[sceneIndex + 1];
    }
    const scene = scenes[sceneIndex];
    if (!scene) break;
    energy += (scene.slide.energy - energy) * 0.65;
    if (energy < 0.04) energy = 0;
    scheduleBeat(
      music,
      { ...scene.slide, energy },
      seed,
      beat,
      elapsed / 1000,
      speed,
    );
  }

  for (const { slide, start } of scenes) {
    if (start >= length) break;
    scheduleCue(cues, slide.cue, start / 1000, speed);
  }
  return context.startRendering();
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
