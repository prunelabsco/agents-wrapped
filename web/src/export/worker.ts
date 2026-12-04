import archivo from '@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2?url';
import mono from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url';
import { encodeMp4, supportsMp4 } from './encode-mp4';
import { encodeGif } from './gif';
import {
  canvasBlob,
  createExportFrames,
  previewFrames,
  type ExportRequest,
} from './frames';

const host = globalThis as unknown as {
  fonts: FontFaceSet;
  onmessage:
    | ((
        event: MessageEvent<
          | ExportRequest
          | { request: ExportRequest; samples?: Float32Array; limit?: number }
        >,
      ) => void)
    | null;
  postMessage(message: unknown): void;
};

let fonts: Promise<unknown> | undefined;
function loadFonts() {
  return (fonts ??= Promise.all([
    new FontFace('Archivo Variable', `url(${archivo})`, {
      weight: '100 900',
      stretch: '62% 125%',
    }).load(),
    new FontFace('JetBrains Mono Variable', `url(${mono})`, {
      weight: '100 800',
    }).load(),
  ]).then((loaded) => loaded.forEach((face) => host.fonts.add(face))));
}

host.onmessage = ({ data }) => {
  void loadFonts()
    .then(async () => {
      const canvas = new OffscreenCanvas(1, 1);
      if ('request' in data) {
        const request = data.request;
        const progress = (progress: number) => host.postMessage({ progress });
        let blob: Blob;
        if (request.preset === 'gif')
          blob = await encodeGif(canvas, request, { progress });
        else if (request.preset === 'card') {
          const frames = createExportFrames(canvas, request);
          try {
            frames.draw(0);
            blob = await canvasBlob(canvas);
          } finally {
            frames.dispose();
          }
        } else {
          if (!(await supportsMp4(Boolean(data.samples)))) {
            host.postMessage({ unsupported: true });
            return;
          }
          blob = await encodeMp4(canvas, request, data.samples, {
            limit: data.limit,
            progress,
          });
        }
        host.postMessage({ blob });
      } else {
        host.postMessage({ blobs: await previewFrames(canvas, data) });
      }
    })
    .catch((error: unknown) =>
      host.postMessage({
        error: error instanceof Error ? error.message : String(error),
      }),
    );
};
