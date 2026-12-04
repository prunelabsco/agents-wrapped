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
