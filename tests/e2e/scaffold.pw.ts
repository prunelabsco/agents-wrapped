import { expect, test } from '@playwright/test';
import { en } from '../../web/src/i18n/en.ts';
import { id } from '../../web/src/i18n/id.ts';

test.use({ locale: 'id-ID', deviceScaleFactor: 3, hasTouch: true });

test('opens both scaffold languages without browser errors', async ({
  page,
  baseURL,
}) => {
  const errors: string[] = [];
  const externalRequests: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== baseURL)
      externalRequests.push(request.url());
  });
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/?demo');
  const canvas = page.getByRole('img').and(page.locator('canvas'));
  await expect(canvas).toBeVisible();
  await expect
    .poll(() =>
      canvas.evaluate((element: HTMLCanvasElement) => {
        const expectedWidth = element.clientWidth * 2;
        return (
          element.width === expectedWidth &&
          element.height === Math.round((expectedWidth * 16) / 9)
        );
      }),
    )
    .toBe(true);
  await expect(canvas).toHaveAccessibleName(
    `${id.scaffoldStatus}. ${id.completePrompt}`,
  );
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  await page.goto('/?demo&lang=en');
  await expect(canvas).toHaveAccessibleName(
    `${en.scaffoldStatus}. ${en.completePrompt}`,
  );
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  expect(errors).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test('renders the same frame when seeking on either canvas type', async ({
  page,
}) => {
  await page.goto('/?demo');
  const frames = await page.evaluate(async (rendererUrl) => {
    const {
      createRenderer,
      stageWidth,
      stageHeight,
    }: typeof import('../../web/src/stage/renderer.ts') = await import(
      rendererUrl
    );
    const canvases = [
      document.createElement('canvas'),
      new OffscreenCanvas(1, 1),
    ];

    return canvases.map((canvas) => {
      const renderer = createRenderer(canvas);
      const context = canvas.getContext('2d');
      if (!renderer || !context) throw new Error('Could not create a renderer');

      renderer.resize(54);
      const draw = (scene: typeof context, time: number) => {
        scene.fillStyle = time === 500 ? '#ffffff' : '#000000';
        scene.fillRect(stageWidth / 2, stageHeight / 2, 100, 100);
      };
      const sample = (time: number) => {
        renderer.renderFrame(time, draw);
        return Array.from(context.getImageData(26, 47, 2, 2).data);
      };

      try {
        return [sample(500), sample(0), sample(500)];
      } finally {
        renderer.dispose();
      }
    });
  }, '/src/stage/renderer.ts');

  for (const [first, earlier, repeated] of frames) {
    expect(first?.[3]).toBe(255);
    expect(first?.slice(-4)).toEqual([255, 255, 255, 255]);
    expect(earlier?.slice(-4)).toEqual([0, 0, 0, 255]);
    expect(repeated).toEqual(first);
  }
  expect(frames[0]).toEqual(frames[1]);
});

test('renders five ASCII modes, deterministic morphs, and both fallbacks', async ({
  page,
}) => {
  await page.goto('/?demo');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const results = await page.evaluate(async (rendererUrl) => {
    const { createRenderer }: typeof import('../../web/src/stage/renderer.ts') =
      await import(rendererUrl);
    const getContext = OffscreenCanvas.prototype.getContext;

    return ['webgl2', 'webgl', 'gradient'].map((backend) => {
      const attempts: string[] = [];
      Object.defineProperty(OffscreenCanvas.prototype, 'getContext', {
        value(this: OffscreenCanvas, type: string, options?: object) {
          if (type === 'webgl2' || type === 'webgl') {
            attempts.push(type);
            if (
              backend === 'gradient' ||
              (backend === 'webgl' && type === 'webgl2')
            )
              return null;
          }
          return Reflect.apply(getContext, this, [type, options]);
        },
      });
      const canvas = new OffscreenCanvas(180, 320);
      const renderer = createRenderer(canvas);
      try {
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context || !renderer)
          throw new Error('Could not create shader test canvas');
        const draw = () => {};
        const signature = () => {
          const { data } = context.getImageData(
            0,
            0,
            canvas.width,
            canvas.height,
          );
          let hash = 0;
          for (const byte of data) hash = (Math.imul(hash, 31) + byte) | 0;
          return hash;
        };
        const modes = ([0, 1, 2, 3, 4] as const).map((mode) => {
          renderer.renderFrame(0, draw, { mode, time: 400 });
          return signature();
        });
        const morph = [0, 300, 600, 300].map((time) => {
          renderer.renderFrame(time, draw, { fromMode: 0, mode: 1, time: 400 });
          return signature();
        });
        renderer.renderFrame(200, draw, {
          fromMode: 0,
          mode: 1,
          time: 1600,
          reducedMotion: true,
        });
        const reduced = signature();
        renderer.renderFrame(0, draw, { mode: 0, time: 1200 });
        const later = signature();
        return {
          attempts,
          modes,
          morph,
          reduced,
          later,
          top: context.getImageData(90, 0, 1, 1).data[0],
          center: context.getImageData(90, 160, 1, 1).data[0],
        };
      } finally {
        renderer?.dispose();
        Object.defineProperty(OffscreenCanvas.prototype, 'getContext', {
          value: getContext,
        });
      }
    });
  }, '/src/stage/renderer.ts');

  expect(results.map(({ attempts }) => attempts)).toEqual([
    ['webgl2'],
    ['webgl2', 'webgl'],
    ['webgl2', 'webgl'],
  ]);
  for (const { modes, morph, reduced, later } of results.slice(0, 2)) {
    expect(new Set(modes).size).toBe(5);
    expect(morph[0]).toBe(modes[0]);
    expect(morph[2]).toBe(modes[1]);
    expect(morph[1]).toBe(morph[3]);
    expect(morph[1]).not.toBe(modes[0]);
    expect(morph[1]).not.toBe(modes[1]);
    expect(reduced).toBe(modes[1]);
    expect(later).not.toBe(modes[0]);
  }
  const gradient = results[2];
  expect(new Set(gradient?.modes).size).toBe(1);
  expect(gradient?.top).toBeGreaterThan(gradient?.center ?? 0);
});

test('draws localized status, progress, and a time-driven prompt on the export canvas', async ({
  page,
}) => {
  await page.goto('/?demo');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const results = await page.evaluate(
    async ({ chromeUrl, rendererUrl, locales }) => {
      const { drawStoryFrame } = await import(chromeUrl);
      const { createRenderer, stageFont, stageWidth, stageHeight } =
        await import(rendererUrl);
      const canvas = new OffscreenCanvas(stageWidth, stageHeight);
      const renderer = createRenderer(canvas);
      const context = canvas.getContext('2d');
      if (!renderer || !context)
        throw new Error('Could not create an export canvas');

      const labels: string[] = [];
      const fillText = context.fillText.bind(context);
      context.fillText = (label, x, y, width) => {
        labels.push(label);
        fillText(label, x, y, width);
      };
      const accent = (x: number, y: number) =>
        context.getImageData(x, y, 1, 1).data[0] === 240;

      try {
        return locales.map(({ locale, messages }) => {
          const format = new Intl.NumberFormat(locale);
          context.font = `${stageFont}, ui-monospace, monospace`;
          const cursorX = Math.floor(
            128 + context.measureText(messages.scaffoldPrompt).width,
          );
          const segmentX = Math.ceil(
            702 + (280 - context.measureText('1/2').width) / 2,
          );
          function frame(
            time: number,
            position: number,
            reducedMotion = false,
          ) {
            labels.length = 0;
            renderer.renderFrame(
              time,
              (scene: OffscreenCanvasRenderingContext2D) => {
                drawStoryFrame(scene, time, {
                  draw: () => {},
                  status: messages.scaffoldStatus,
                  prompt:
                    position === 1
                      ? messages.scaffoldPrompt
                      : messages.completePrompt,
                  position,
                  total: 2,
                  format,
                  reducedMotion,
                });
              },
            );
            return {
              labels: [...labels],
              nextSegment: accent(segmentX, 88),
              cursor: accent(cursorX, 1814),
            };
          }
          return {
            first: frame(125, 1),
            hidden: frame(750, 1).cursor,
            again: frame(125, 1).cursor,
            reduced: frame(750, 1, true).cursor,
            last: frame(125, 2),
          };
        });
      } finally {
        renderer.dispose();
      }
    },
    {
      chromeUrl: '/src/stage/scene/bar.ts',
      rendererUrl: '/src/stage/renderer.ts',
      locales: [
        { locale: 'en', messages: en },
        { locale: 'id', messages: id },
      ],
    },
  );

  for (const [index, messages] of [en, id].entries()) {
    expect(results[index]).toMatchObject({
      first: {
        labels: [messages.scaffoldStatus, '1/2', '>', messages.scaffoldPrompt],
        nextSegment: false,
        cursor: true,
      },
      hidden: false,
      again: true,
      reduced: true,
      last: {
        labels: [messages.scaffoldStatus, '2/2', '>', messages.completePrompt],
        nextSegment: true,
      },
    });
  }
});

test('navigates and pauses the stage through its overlay and keyboard', async ({
  page,
}) => {
  const moduleUrls: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') moduleUrls.push(request.url());
  });
  await page.clock.install();
  await page.goto('/?demo&lang=en');
  await expect(page.getByRole('img')).toBeVisible();
  const reactUrl = moduleUrls.find((url) => /\/react\.js(?:\?|$)/.test(url));
  const reactDomUrl = moduleUrls.find((url) =>
    /\/react-dom_client\.js(?:\?|$)/.test(url),
  );
  if (!reactUrl || !reactDomUrl) throw new Error('Missing React modules');

  await page.evaluate(
    async ({ playerUrl, messages, reactUrl, reactDomUrl }) => {
      const { default: React } = await import(reactUrl);
      const { default: ReactDOM } = await import(reactDomUrl);
      const { Player } = await import(playerUrl);

      document.getElementById('root')?.remove();
      const mount = document.createElement('main');
      document.body.append(mount);
      ReactDOM.createRoot(mount).render(
        React.createElement(Player, {
          messages,
          slides: ['Synthetic first slide', 'Synthetic second slide'].map(
            (a11y) => ({
              id: a11y,
              a11y,
              status: a11y,
              draw: (context: CanvasRenderingContext2D, time: number) => {
                context.fillStyle = `rgb(${Math.floor(time / 8) % 256}, 0, 0)`;
                context.fillRect(0, 0, 1080, 1920);
              },
            }),
          ),
        }),
      );
    },
    {
      playerUrl: '/src/player/Player.tsx',
      messages: en,
      reactUrl,
      reactDomUrl,
    },
  );

  const live = page.locator('[aria-live="polite"]');
  const previous = page.getByRole('button', { name: en.previousSlide });
  const next = page.getByRole('button', { name: en.nextSlide });
  const readFrame = () =>
    page
      .locator('canvas')
      .evaluate(
        (canvas: HTMLCanvasElement) =>
          canvas.getContext('2d')?.getImageData(0, 0, 1, 1).data[0],
      );
  await expect(live).toHaveText('Synthetic first slide');
  await expect(previous).toBeDisabled();
  await next.tap();
  await expect(live).toHaveText('Synthetic second slide');
  await expect(next).toBeDisabled();
  await page.keyboard.press('ArrowLeft');
  await expect(live).toHaveText('Synthetic first slide');
  await page.keyboard.press('ArrowRight');
  await expect(live).toHaveText('Synthetic second slide');

  await page.keyboard.press('Space');
  await page.clock.runFor(50);
  const pausedFrame = await readFrame();
  await page.clock.runFor(150);
  expect(await readFrame()).toBe(pausedFrame);
  await page.keyboard.press('Space');
  await page.clock.runFor(150);
  expect(await readFrame()).not.toBe(pausedFrame);

  await previous.hover();
  await page.mouse.down();
  await page.clock.runFor(300);
  const heldFrame = await readFrame();
  await page.clock.runFor(150);
  expect(await readFrame()).toBe(heldFrame);
  await page.mouse.up();
  await page.clock.runFor(150);
  expect(await readFrame()).not.toBe(heldFrame);
  await expect(live).toHaveText('Synthetic second slide');
  await previous.click();
  await expect(live).toHaveText('Synthetic first slide');
});
