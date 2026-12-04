import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import {
  createExportFrames,
  type ExportCanvas,
  type ExportRequest,
} from './frames';

export async function encodeGif(
  canvas: ExportCanvas,
  request: ExportRequest,
  options: {
    progress(fraction: number): void;
    signal?: AbortSignal;
    yieldFrame?: () => Promise<void>;
  },
) {
  const frames = createExportFrames(canvas, request);
  const context = canvas.getContext('2d');
  if (!context) {
    frames.dispose();
    throw new Error('GIF canvas unavailable');
  }
  const fps = 12;
  const frameMs = 1000 / fps;
  const count = Math.ceil(frames.duration / frameMs);
  const { width, height } = canvas;
  const encoder = GIFEncoder();
  const pixels = () => context.getImageData(0, 0, width, height).data;
  try {
    frames.draw(Math.min(frames.duration * 0.6, 2400));
    const palette = quantize(pixels(), 128, { format: 'rgb444' });
    for (let index = 0; index < count; index++) {
      options.signal?.throwIfAborted();
      const time = Math.round((index * frameMs) / 10) * 10;
      const end =
        Math.round(Math.min(frames.duration, (index + 1) * frameMs) / 10) * 10;
      frames.draw(index * frameMs);
      encoder.writeFrame(
        applyPalette(pixels(), palette, 'rgb444'),
        width,
        height,
        {
          delay: Math.max(10, end - time),
          ...(index === 0 && { palette }),
        },
      );
      if (index % 3 === 0) options.progress(index / count);
      await options.yieldFrame?.();
    }
    encoder.finish();
    options.progress(1);
    return new Blob([encoder.bytes()], { type: 'image/gif' });
  } finally {
    frames.dispose();
  }
}
