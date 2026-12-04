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
  for (const [index, { slide, start }] of scenes.entries()) {
    if (start >= length) break;
    const end = Math.min(length, scenes[index + 1]?.start ?? duration);
    const bus = context.createGain();
    bus.connect(context.destination);
    bus.gain.setValueAtTime(0.42, start / 1000);
    bus.gain.setValueAtTime(0.42, Math.max(start, end - 25) / 1000);
    bus.gain.linearRampToValueAtTime(0, end / 1000);
    const seed = musicSeed(request.data.recap?.year ?? 0, slide.id);
    scheduleCue(bus, slide.cue, start / 1000, speed);
    for (let beat = 0; start + (beat * beatMs) / speed < end; beat++) {
      scheduleBeat(
        bus,
        slide,
        seed,
        beat,
        (start + (beat * beatMs) / speed) / 1000,
        speed,
      );
    }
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
