import { expect, test } from '@playwright/test';
import { en } from '../../web/src/i18n/en.ts';
import { id } from '../../web/src/i18n/id.ts';

test.use({ locale: 'id-ID', deviceScaleFactor: 3 });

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
    `${id.scaffoldStatus}. ${id.scaffoldPrompt}`,
  );
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  await page.goto('/?demo&lang=en');
  await expect(canvas).toHaveAccessibleName(
    `${en.scaffoldStatus}. ${en.scaffoldPrompt}`,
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
    expect(first?.slice(0, 4)).toEqual([13, 7, 5, 255]);
    expect(first?.slice(-4)).toEqual([255, 255, 255, 255]);
    expect(earlier?.slice(-4)).toEqual([0, 0, 0, 255]);
    expect(repeated).toEqual(first);
  }
  expect(frames[0]).toEqual(frames[1]);
});
