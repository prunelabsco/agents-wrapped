import { soundtrackEnergy } from './audio-offline';
import { createExportFrames, type ExportRequest } from './frames';

export function realtimeMimeType() {
  if (typeof MediaRecorder === 'undefined') return;
  return ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'].find(
    (type) => MediaRecorder.isTypeSupported(type),
  );
}

export async function encodeRealtime(
  canvas: HTMLCanvasElement,
  request: ExportRequest,
  audio: AudioBuffer | undefined,
  signal: AbortSignal,
  progress: (fraction: number) => void,
) {
  const mimeType = realtimeMimeType();
  if (!mimeType || !canvas.captureStream)
    throw new Error('Realtime recording unavailable');
  signal.throwIfAborted();
  const frames = createExportFrames(canvas, request);
  const audioContext = audio && new AudioContext();
  const stream = canvas.captureStream(30);
  let soundtrack: AudioBufferSourceNode | undefined;
  let animation = 0;

  try {
    if (audio && audioContext) {
      await audioContext.resume();
      const destination = audioContext.createMediaStreamDestination();
      soundtrack = audioContext.createBufferSource();
      soundtrack.buffer = audio;
      soundtrack.connect(destination);
      for (const track of destination.stream.getAudioTracks())
        stream.addTrack(track);
    }

    signal.throwIfAborted();
    const samples = audio?.getChannelData(0);
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 2_250_000,
      audioBitsPerSecond: 128_000,
    });
    const chunks: Blob[] = [];
    return await new Promise<Blob>((resolve, reject) => {
      const stop = () => {
        cancelAnimationFrame(animation);
        if (recorder.state !== 'inactive') recorder.stop();
      };
      const abort = () => {
        stop();
        reject(signal.reason);
      };
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      recorder.onstop = () => {
        signal.removeEventListener('abort', abort);
        progress(1);
        resolve(new Blob(chunks, { type: recorder.mimeType }));
      };
      recorder.onerror = () => {
        stop();
        reject(new Error('Realtime recording failed'));
      };
      signal.addEventListener('abort', abort, { once: true });
      try {
        frames.draw(0);
        recorder.start(1000);
        soundtrack?.start();
        const started = performance.now();
        const tick = () => {
          try {
            const elapsed = performance.now() - started;
            if (elapsed >= frames.duration) {
              stop();
              return;
            }
            frames.draw(elapsed, soundtrackEnergy(samples, elapsed));
            progress(elapsed / frames.duration);
            animation = requestAnimationFrame(tick);
          } catch (error) {
            stop();
            reject(error);
          }
        };
        animation = requestAnimationFrame(tick);
      } catch (error) {
        signal.removeEventListener('abort', abort);
        reject(error);
      }
    });
  } finally {
    cancelAnimationFrame(animation);
    for (const track of stream.getTracks()) track.stop();
    if (audioContext) void audioContext.close().catch(() => undefined);
    frames.dispose();
  }
}
