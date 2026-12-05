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
      const { createExportFrames, exportData } = await import(framesUrl);
      const recap = await fetch('/api/demo').then((response) =>
        response.json(),
      );
      const data = exportData(
        { recap, stats: recap.combined, hideProjects: false, speed: 1.5 },
        true,
        'en',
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
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Missing canvas');
      const labels: string[] = [];
      const fillText = ctx.fillText.bind(ctx);
      ctx.fillText = (label, x, y, maxWidth) => {
        labels.push(label);
        fillText(label, x, y, maxWidth);
      };
      const frames = createExportFrames(canvas, request);
      frames.draw(2200);
      frames.dispose();
      const promptFrames = createExportFrames(canvas, {
        ...request,
        activeSlide: 'first-prompt',
      });
      promptFrames.draw(0);
      promptFrames.dispose();
      const GIF = await renderExport(request, opts);
      const offscreen = window.OffscreenCanvas;
      let PNG: Blob;
      try {
        Object.defineProperty(window, 'OffscreenCanvas', {
          value: undefined,
          configurable: true,
        });
        PNG = await renderExport({ ...request, preset: 'card' }, opts);
      } finally {
        Object.defineProperty(window, 'OffscreenCanvas', {
          value: offscreen,
          configurable: true,
        });
      }
      const gif = new DataView(await GIF.slice(0, 10).arrayBuffer());
      const png = new DataView(await PNG.slice(0, 24).arrayBuffer());
      return {
        gif: [GIF.type, gif.getUint16(6, true), gif.getUint16(8, true)],
        png: [PNG.type, png.getUint32(16), png.getUint32(20)],
        alias: data.stats.projects[0].label,
        labels,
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
  expect(result.labels).toContain('project-01');
  expect(result.labels).not.toContain('Atlas');
  expect(result.privatePrompt).toBe('Prompt hidden for privacy');
  expect(result.labels).toContain('Prompt hidden for privacy');
  expect(result.containsSourceProject).toBe(false);
});

test('animates the exported Story quiz at the peak-hour result', async ({
  page,
}) => {
  await page.goto('/?demo=multi&lang=id');
  const result = await page.evaluate(async (source) => {
    const { createExportFrames, makeTimeline } = await import(source);
    const recap = await fetch('/api/demo?agents=all').then((response) =>
      response.json(),
    );
    const request = {
      preset: 'story',
      data: { recap, stats: recap.combined, hideProjects: false, speed: 1 },
      locale: 'id',
      activeSlide: 'cover',
      reducedMotion: false,
      sound: false,
    };
    const scene = makeTimeline(request).scenes.find(
      ({ slide }: { slide: { id: string } }) => slide.id === 'quiz',
    );
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!scene || !context) throw new Error('Missing quiz scene or canvas');
    const drawn: string[] = [];
    let opacity = -1;
    const fill = context.fillText.bind(context);
    context.fillText = (label, x, y, width) => {
      drawn.push(label);
      if (label === 'Jam paling aktif') opacity = context.globalAlpha;
      fill(label, x, y, width);
    };
    const frames = createExportFrames(canvas, request);
    try {
      frames.draw(scene.start);
      const startingOpacity = opacity;
      frames.draw(scene.start + 160);
      const enteringOpacity = opacity;
      frames.draw(scene.start + 550);
      const settledOpacity = opacity;
      const reduced = createExportFrames(canvas, {
        ...request,
        reducedMotion: true,
      });
      try {
        reduced.draw(scene.start);
        return {
          drawn,
          startingOpacity,
          enteringOpacity,
          settledOpacity,
          reducedOpacity: opacity,
        };
      } finally {
        reduced.dispose();
      }
    } finally {
      frames.dispose();
    }
  }, '/src/export/frames.ts');
  expect(result.drawn).toContain('Jam paling aktif');
  expect(result.drawn).toContain('20.00');
  expect(result.drawn).not.toContain('Jam berapa kamu paling aktif?');
  expect(result.startingOpacity).toBe(0);
  expect(result.enteringOpacity).toBeGreaterThan(0);
  expect(result.enteringOpacity).toBeLessThan(1);
  expect(result.settledOpacity).toBe(1);
  expect(result.reducedOpacity).toBe(1);
});

test('keeps only Story highlights and skips a private first prompt', async ({
  page,
}) => {
  await page.goto('/?demo=multi&lang=en');
  const result = await page.evaluate(async (source) => {
    const { exportData, makeTimeline } = await import(source);
    const recap = await fetch('/api/demo?agents=all').then((response) =>
      response.json(),
    );
    const data = {
      recap,
      stats: recap.combined,
      hideProjects: false,
      speed: 0.75,
    };
    const timelines = [false, true].map((hideProjects) => {
      const request = {
        preset: 'story',
        data: exportData(data, hideProjects, 'en'),
        locale: 'en',
        activeSlide: 'first-prompt',
        sound: true,
        reducedMotion: false,
      };
      const { scenes, duration } = makeTimeline(request);
      return {
        slides: scenes.map(({ slide }: { slide: { id: string } }) => slide.id),
        duration,
        singleSlide: makeTimeline({ ...request, preset: 'slide' }).scenes[0]
          ?.slide.id,
      };
    });
    const promptDurations = [
      'Hi',
      'Read this synthetic prompt. '.repeat(10),
    ].map((text) => {
      const request = {
        preset: 'story',
        data: {
          ...data,
          speed: 1,
          stats: {
            ...data.stats,
            firstPrompt: { ...data.stats.firstPrompt, text },
          },
        },
        locale: 'en',
        activeSlide: 'first-prompt',
        sound: true,
        reducedMotion: false,
      };
      const { scenes } = makeTimeline(request);
      return (scenes[2]?.start ?? 0) - (scenes[1]?.start ?? 0);
    });
    return { timelines, promptDurations };
  }, '/src/export/frames.ts');
  const highlights = [
    'cover',
    'first-prompt',
    'days',
    'quiz',
    'hours',
    'model',
    'projects',
    'persona',
    'lineup',
    'summary',
  ];
  expect(result.timelines[0]?.slides).toEqual(highlights);
  expect(result.timelines[1]?.slides).toEqual(
    highlights.filter((slide) => slide !== 'first-prompt'),
  );
  for (const timeline of result.timelines) {
    expect(timeline.duration).toBeLessThanOrEqual(60_000);
    expect(timeline.singleSlide).toBe('first-prompt');
  }
  expect(result.promptDurations[0]).toBeGreaterThanOrEqual(2500);
  expect(result.promptDurations[0]).toBeLessThan(3000);
  expect(result.promptDurations[1]).toBeGreaterThan(5500);
  expect(result.promptDurations[1]).toBeLessThanOrEqual(6000);
});

test('uses the localized ExportSheet, cancels a job, and downloads a private card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?demo&lang=id&hideProjects=1&mute');
  await page.getByRole('button', { name: 'Unduh', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Unduh' });
  await expect(
    dialog.getByRole('checkbox', { name: 'Sembunyikan nama project' }),
  ).toBeChecked();
  await expect(
    dialog.getByRole('checkbox', { name: 'Sertakan suara' }),
  ).not.toBeChecked();
  const help = dialog.getByRole('button', {
    name: 'Tentang penyamaran project',
  });
  await help.hover();
  await expect(dialog.getByRole('tooltip')).toHaveCSS('opacity', '1');
  await expect(help).toHaveAccessibleDescription(/project-01/);
  await expect(
    dialog.getByRole('img', { name: 'Frame pertama' }),
  ).toBeVisible();
  await expect(
    dialog.getByRole('img', { name: 'Frame terakhir' }),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Unduh', exact: true }).click();
  await dialog.getByRole('button', { name: 'Batalkan ekspor' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Ekspor dibatalkan.');
  await dialog.getByRole('button', { name: /^Format:/ }).click();
  await dialog
    .getByRole('button', { name: 'Kartu · PNG', exact: true })
    .click();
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

test('exports and plays a 60-second Story MP4 under 20 MB', async ({
  page,
}, testInfo) => {
  test.setTimeout(180_000);
  await page.goto('/?demo=multi&lang=en');
  const supported = await page.evaluate(async (url) => {
    const { supportsMp4 } = await import(url);
    return supportsMp4(true);
  }, '/src/export/encode-mp4.ts');
  test.skip(!supported, 'The browser has no H.264 or AAC encoder');

  const downloadPromise = page.waitForEvent('download', { timeout: 175_000 });
  const result = await page.evaluate(
    async ({ renderUrl, framesUrl }) => {
      const { renderExport } = await import(renderUrl);
      const { exportData } = await import(framesUrl);
      const recap = await fetch('/api/demo?agents=all').then((response) =>
        response.json(),
      );
      const data = exportData(
        { recap, stats: recap.combined, hideProjects: false, speed: 0.75 },
        false,
        'en',
      );
      const started = performance.now();
      const blob: Blob = await renderExport(
        {
          data,
          preset: 'story',
          locale: 'en',
          activeSlide: 'cover',
          reducedMotion: false,
          sound: true,
        },
        {
          signal: new AbortController().signal,
          progress: () => {},
        },
      );
      const elapsed = performance.now() - started;
      const link = document.createElement('a');
      const source = URL.createObjectURL(blob);
      link.href = source;
      link.download = 'story-60s.mp4';
      link.click();

      const video = document.createElement('video');
      video.src = source;
      video.muted = true;
      video.playsInline = true;
      await video.play();
      const played = new Promise<number>((resolve) => {
        video.addEventListener('timeupdate', () => {
          if (video.currentTime > 0) resolve(video.currentTime);
        });
      });
      const currentTime = await played;
      video.pause();
      const info = {
        currentTime,
        size: blob.size,
        type: blob.type,
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
        elapsed,
      };
      video.removeAttribute('src');
      URL.revokeObjectURL(source);
      return info;
    },
    {
      renderUrl: '/src/export/render-export.ts',
      framesUrl: '/src/export/frames.ts',
    },
  );

  const download = await downloadPromise;
  const file = testInfo.outputPath('story-60s.mp4');
  await download.saveAs(file);
  console.log(
    `Story MP4: ${result.size} bytes, ${(result.elapsed / 1000).toFixed(1)} s encode, ${file}`,
  );
  expect(result.type).toBe('video/mp4');
  expect(result.size).toBeLessThan(20_000_000);
  expect(result.duration).toBeGreaterThan(59.5);
  expect(result.duration).toBeLessThanOrEqual(60);
  expect(result.width).toBe(1080);
  expect(result.height).toBe(1920);
  expect(result.currentTime).toBeGreaterThan(0);
  expect(result.elapsed).toBeLessThan(60_000);
});
