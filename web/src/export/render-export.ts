import { renderSoundtrack } from './audio-offline';
import { encodeMp4, supportsMp4 } from './encode-mp4';
import { encodeRealtime } from './encode-realtime';
import { canvasBlob, createExportFrames, type ExportRequest } from './frames';
import { encodeGif } from './gif';

interface ExportOptions {
  signal: AbortSignal;
  progress(fraction: number): void;
  mode?(realtime: boolean): void;
  limit?: number;
}

interface WorkerReply {
  blob?: Blob;
  error?: string;
  unsupported?: boolean;
  progress?: number;
}

function runWorker(
  request: ExportRequest,
  audio: AudioBuffer | undefined,
  options: ExportOptions,
) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
  });
  const { signal, progress } = options;
  const samples = audio?.getChannelData(0).slice();
  let abort: (() => void) | undefined;
  const result = new Promise<Blob | undefined>((resolve, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = (event) => {
      event.preventDefault();
      reject(new Error(event.message));
    };
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      if (data.blob) resolve(data.blob);
      else if (data.unsupported) resolve(undefined);
      else if (data.error) reject(new Error(data.error));
      else if (data.progress !== undefined) progress(data.progress);
    };
    worker.postMessage(
      { request, samples, limit: options.limit },
      samples ? [samples.buffer] : [],
    );
    signal.throwIfAborted();
  });
  return result.finally(() => {
    if (abort) signal.removeEventListener('abort', abort);
    worker.terminate();
  });
}

export async function renderExport(
  request: ExportRequest,
  options: ExportOptions,
) {
  const { signal, progress } = options;
  signal.throwIfAborted();
  const isVideo = request.preset === 'story' || request.preset === 'slide';
  const audio =
    isVideo && request.sound
      ? await renderSoundtrack(request, options.limit)
      : undefined;
  signal.throwIfAborted();

  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    try {
      const blob = await runWorker(request, audio, options);
      if (blob) return blob;
    } catch {
      signal.throwIfAborted();
    }
  }

  await document.fonts.ready;
  signal.throwIfAborted();
  const canvas = document.createElement('canvas');
  const yieldFrame = () =>
    new Promise<void>((resolve) => setTimeout(resolve, 0));
  if (request.preset === 'gif')
    return encodeGif(canvas, request, { ...options, yieldFrame });
  if (request.preset === 'card') {
    const frames = createExportFrames(canvas, request);
    try {
      frames.draw(0);
      const blob = await canvasBlob(canvas);
      signal.throwIfAborted();
      return blob;
    } finally {
      frames.dispose();
    }
  }

  if (await supportsMp4(Boolean(audio))) {
    try {
      return await encodeMp4(canvas, request, audio?.getChannelData(0), {
        ...options,
        yieldFrame,
      });
    } catch {
      signal.throwIfAborted();
    }
  }

  options.mode?.(true);
  progress(0);
  return encodeRealtime(
    document.createElement('canvas'),
    request,
    audio,
    signal,
    progress,
  );
}
