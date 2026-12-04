import archivo from '@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2?url';
import mono from '@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url';
import { previewFrames, type ExportRequest } from './frames';

const host = globalThis as unknown as {
  fonts: FontFaceSet;
  onmessage: ((event: MessageEvent<ExportRequest>) => void) | null;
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
    .then(() => previewFrames(new OffscreenCanvas(1, 1), data))
    .then(
      (blobs) => host.postMessage({ blobs }),
      () => host.postMessage({ error: true }),
    );
};
