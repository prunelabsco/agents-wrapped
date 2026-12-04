import {
  AudioSample,
  AudioSampleSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';
import { audioSampleRate, soundtrackEnergy } from './audio-offline';
import {
  createExportFrames,
  type ExportCanvas,
  type ExportRequest,
} from './frames';

const fps = 30;
const videoBitrate = 2_250_000;
const audioBitrate = 128_000;

export async function supportsMp4(sound: boolean) {
  return (
    (await canEncodeVideo('avc', {
      width: 1080,
      height: 1920,
      bitrate: videoBitrate,
      frameRate: fps,
    })) &&
    (!sound ||
      (await canEncodeAudio('aac', {
        numberOfChannels: 1,
        sampleRate: audioSampleRate,
        bitrate: audioBitrate,
      })))
  );
}

export async function encodeMp4(
  canvas: ExportCanvas,
  request: ExportRequest,
  samples: Float32Array | undefined,
  options: {
    progress: (fraction: number) => void;
    signal?: AbortSignal;
    limit?: number;
    yieldFrame?: () => Promise<void>;
  },
) {
  const frames = createExportFrames(canvas, request);
  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
    target,
  });
  const source = new CanvasSource(canvas, {
    codec: 'avc',
    bitrate: videoBitrate,
    bitrateMode: 'constant',
    keyFrameInterval: 2,
  });
  output.addVideoTrack(source, { frameRate: fps });
  const audio =
    samples && new AudioSampleSource({ codec: 'aac', bitrate: audioBitrate });
  if (audio) output.addAudioTrack(audio);

  try {
    await output.start();
    const duration =
      Math.min(frames.duration, options.limit ?? Infinity) / 1000;
    const totalFrames = Math.ceil(duration * fps);
    let sampleIndex = 0;
    const lastSample = Math.min(
      samples?.length ?? 0,
      Math.ceil(duration * audioSampleRate),
    );

    for (let index = 0; index < totalFrames; index++) {
      options.signal?.throwIfAborted();
      const time = index / fps;
      if (samples && audio) {
        const end = Math.min(
          lastSample,
          Math.ceil(((time + 1 / fps) * audioSampleRate) / 1024) * 1024,
        );
        if (end > sampleIndex) {
          const sample = new AudioSample({
            data: samples.subarray(sampleIndex, end),
            format: 'f32',
            numberOfChannels: 1,
            sampleRate: audioSampleRate,
            timestamp: sampleIndex / audioSampleRate,
          });
          try {
            await audio.add(sample);
          } finally {
            sample.close();
          }
          sampleIndex = end;
        }
      }
      frames.draw(time * 1000, soundtrackEnergy(samples, time * 1000));
      await source.add(time, Math.min(1 / fps, duration - time));
      if (index % 6 === 0) options.progress(index / totalFrames);
      await options.yieldFrame?.();
    }

    source.close();
    audio?.close();
    await output.finalize();
    options.signal?.throwIfAborted();
    if (!target.buffer) throw new Error('No MP4 data');
    options.progress(1);
    return new Blob([target.buffer], { type: 'video/mp4' });
  } catch (error) {
    await output.cancel().catch(() => undefined);
    throw error;
  } finally {
    frames.dispose();
  }
}
