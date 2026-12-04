import { expect, test } from '@playwright/test';

test('renders export previews in an OffscreenCanvas worker', async ({
  page,
}) => {
  await page.goto('/?demo&lang=en');
  const result = await page.evaluate(async () => {
    const recap = await fetch('/api/demo').then((response) => response.json());
    const worker = new Worker('/src/export/worker.ts', { type: 'module' });
    try {
      return await new Promise<number[]>((resolve, reject) => {
        worker.onerror = (event) => reject(new Error(event.message));
        worker.onmessage = (event) => {
          if (event.data.error) reject(new Error('Worker preview failed'));
          else resolve(event.data.blobs.map((blob: Blob) => blob.size));
        };
        worker.postMessage({
          preset: 'story',
          data: { recap, stats: recap.combined, hideProjects: false, speed: 1 },
          locale: 'en',
          activeSlide: 'cover',
          reducedMotion: false,
          sound: false,
        });
      });
    } finally {
      worker.terminate();
    }
  });
  expect(result).toHaveLength(2);
  expect(result.every((size) => size > 1000)).toBe(true);
});

test('encodes a worker MP4 with the offline soundtrack when codecs are supported', async ({
  page,
}) => {
  await page.goto('/?demo&lang=en');
  const result = await page.evaluate(async (audioUrl) => {
    const { renderSoundtrack } = await import(audioUrl);
    const recap = await fetch('/api/demo').then((response) => response.json());
    const request = {
      preset: 'slide',
      data: { recap, stats: recap.combined, hideProjects: false, speed: 1 },
      locale: 'en',
      activeSlide: 'days',
      reducedMotion: false,
      sound: true,
    };
    const audio: AudioBuffer = await renderSoundtrack(request, 1500);
    const samples = audio.getChannelData(0).slice();
    const audible = samples.some((sample) => Math.abs(sample) > 0.01);
    const worker = new Worker('/src/export/worker.ts', { type: 'module' });
    try {
      return await new Promise<{ audible: boolean; fileType?: string }>(
        (resolve, reject) => {
          worker.onerror = (event) => reject(new Error(event.message));
          worker.onmessage = async ({ data }) => {
            if (data.error) reject(new Error(data.error));
            if (data.unsupported) resolve({ audible });
            if (data.blob)
              resolve({
                audible,
                fileType: new TextDecoder().decode(
                  await data.blob.slice(4, 8).arrayBuffer(),
                ),
              });
          };
          worker.postMessage({ request, samples, limit: 1500 }, [
            samples.buffer,
          ]);
        },
      );
    } finally {
      worker.terminate();
    }
  }, '/src/export/audio-offline.ts');
  expect(result.audible).toBe(true);
  test.skip(
    result.fileType === undefined,
    'The browser has no H.264 or AAC encoder',
  );
  expect(result.fileType).toBe('ftyp');
});

test('records a realtime fallback and can abort a second recording', async ({
  page,
}) => {
  await page.goto('/?demo&lang=en');
  const result = await page.evaluate(async (url) => {
    const { encodeRealtime } = await import(url);
    const recap = await fetch('/api/demo').then((response) => response.json());
    const request = {
      preset: 'slide',
      data: { recap, stats: recap.combined, hideProjects: false, speed: 1.5 },
      locale: 'en',
      activeSlide: 'intro',
      reducedMotion: true,
      sound: false,
    };
    const controller = new AbortController();
    const finished = await encodeRealtime(
      document.createElement('canvas'),
      request,
      undefined,
      controller.signal,
      () => {},
    );
    const interrupted = new AbortController();
    const recording = encodeRealtime(
      document.createElement('canvas'),
      request,
      undefined,
      interrupted.signal,
      () => {},
    );
    interrupted.abort();
    const aborted = await recording.then(
      () => false,
      (error: DOMException) => error.name === 'AbortError',
    );
    return { type: finished.type, bytes: finished.size, aborted };
  }, '/src/export/encode-realtime.ts');
  expect(result.type).toMatch(/^video\/(mp4|webm)/);
  expect(result.bytes).toBeGreaterThan(1000);
  expect(result.aborted).toBe(true);
});
