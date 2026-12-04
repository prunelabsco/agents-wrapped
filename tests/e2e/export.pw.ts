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

test('encodes GIF and PNG presets and aliases private fields before rendering', async ({
  page,
}) => {
  await page.goto('/?demo&lang=en');
  const result = await page.evaluate(
    async ({ renderUrl, framesUrl }) => {
      const { renderExport } = await import(renderUrl);
      const { exportData } = await import(framesUrl);
      const recap = await fetch('/api/demo').then((response) =>
        response.json(),
      );
      const data = exportData(
        { recap, stats: recap.combined, hideProjects: false, speed: 1.5 },
        true,
      );
      const request = {
        preset: 'gif',
        data,
        locale: 'en',
        activeSlide: 'projects',
        reducedMotion: true,
        sound: false,
      };
      const opts = { signal: new AbortController().signal, progress: () => {} };
      const GIF = await renderExport(request, opts);
      const PNG = await renderExport({ ...request, preset: 'card' }, opts);
      const gif = new DataView(await GIF.slice(0, 10).arrayBuffer());
      const png = new DataView(await PNG.slice(0, 24).arrayBuffer());
      return {
        gif: [GIF.type, gif.getUint16(6, true), gif.getUint16(8, true)],
        png: [PNG.type, png.getUint32(16), png.getUint32(20)],
        alias: data.stats.projects[0].label,
        privatePrompt: data.stats.firstPrompt.text,
        containsSourceProject: JSON.stringify(data).includes('Atlas'),
      };
    },
    {
      renderUrl: '/src/export/render-export.ts',
      framesUrl: '/src/export/frames.ts',
    },
  );
  expect(result.gif).toEqual(['image/gif', 540, 960]);
  expect(result.png).toEqual(['image/png', 1080, 1920]);
  expect(result.alias).toBe('project-01');
  expect(result.privatePrompt).toBe('•••');
  expect(result.containsSourceProject).toBe(false);
});

test('uses the localized ExportSheet, cancels a job, and downloads a private card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?demo&lang=id&hideProjects=1&mute');
  await page.getByRole('button', { name: 'Ekspor', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Ekspor' });
  await expect(
    dialog.getByRole('checkbox', { name: 'Sembunyikan nama project' }),
  ).toBeChecked();
  await expect(
    dialog.getByRole('checkbox', { name: 'Sertakan suara' }),
  ).not.toBeChecked();
  await expect(
    dialog.getByRole('img', { name: 'Frame pertama' }),
  ).toBeVisible();
  await expect(
    dialog.getByRole('img', { name: 'Frame terakhir' }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Unduh', exact: true }).click();
  await dialog.getByRole('button', { name: 'Batalkan ekspor' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Ekspor dibatalkan.');
  await dialog.getByRole('combobox', { name: 'Format' }).selectOption('card');
  await expect(
    dialog.getByRole('checkbox', { name: 'Sertakan suara' }),
  ).toBeDisabled();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Unduh', exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(
    'agents-wrapped-2026-claude-summary.png',
  );
  await expect(dialog.getByRole('status')).toHaveText('Unduhan siap.');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});
