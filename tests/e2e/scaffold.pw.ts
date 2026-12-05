import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { scan } from '../../src/cli/scan.ts';
import { aggregateYear } from '../../src/core/aggregate.ts';
import type { WrappedData } from '../../src/shared/schema.ts';
import { countUp } from '../../web/src/fx/count-up.ts';
import { decode } from '../../web/src/fx/decode.ts';
import { stagger } from '../../web/src/fx/stagger.ts';
import { typeText } from '../../web/src/fx/type-text.ts';
import { detectLanguage } from '../../web/src/i18n/detect.ts';
import { en } from '../../web/src/i18n/en.ts';
import { id } from '../../web/src/i18n/id.ts';

const renderModules = {
  rendererUrl: '/src/stage/renderer.ts',
  paletteUrl: '/src/theme/palettes.ts',
};

const loadDemoRecap = () =>
  scan(
    { range: { year: 2026 }, agents: ['claude'], demo: true },
    { home: '', envVars: {} },
    () => {},
  );

const emptyTokenUsage = {
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  reasoning: 0,
};

test.use({ locale: 'id-ID', deviceScaleFactor: 3, hasTouch: true });

test('uses the browser language unless a supported override is present', () => {
  expect(detectLanguage('id-ID')).toBe('id');
  expect(detectLanguage('fr-FR')).toBe('en');
  expect(detectLanguage('id-ID', 'en')).toBe('en');
  expect(detectLanguage('fr-FR', 'id')).toBe('id');
  expect(detectLanguage('id-ID', 'fr')).toBe('id');
});

test('computes text, counts, and entrances from the requested time', () => {
  const title = 'A👩🏽‍💻e\u0301';
  expect(typeText(title, -100)).toBe('');
  expect(typeText(title, 68)).toBe('A👩🏽‍💻');
  expect(typeText(title, 102)).toBe(title);
  expect(typeText(title, 34)).toBe('A');

  expect(countUp(16, -100)).toBe(0);
  expect(countUp(-12.5, 1200)).toBe(-12.5);
  expect(countUp(16, 600)).toBe(15);

  const number = '1.234';
  const frame = decode(number, 600, { seed: 7 });
  expect(frame).toMatch(/^1\.[A-Z0-9]{3}$/u);
  expect(decode(number, 600, { seed: 17 })).not.toBe(frame);
  expect(decode(number, 650, { seed: 7 })).not.toBe(frame);
  expect(decode(number, 1200, { seed: 7 })).toBe(number);
  expect(decode(number, 600, { seed: 7 })).toBe(frame);

  expect(stagger(2, 139)).toBe(0);
  expect(stagger(2, 320)).toBe(0.875);
  expect(stagger(2, 500)).toBe(1);

  const reducedMotion = { reducedMotion: true };
  expect(typeText(title, 0, reducedMotion)).toBe(title);
  expect(countUp(16, 0, reducedMotion)).toBe(16);
  expect(decode(number, 0, reducedMotion)).toBe(number);
  expect(stagger(2, 0, reducedMotion)).toBe(1);
});

test('filters conditional slides in registry order', async ({ page }) => {
  const single = await loadDemoRecap();
  const multi: WrappedData = {
    ...single,
    agents: [...single.agents, { agent: 'codex' }],
    perAgent: { ...single.perAgent, codex: single.combined },
  };
  const claudeChat = { conversations: 1, messages: 2 };
  await page.goto('/?demo');
  const ids = await page.evaluate(
    async ({ registryUrl, recaps }) => {
      const { slideRegistry, selectSlides } = await import(registryUrl);
      const [cover] = slideRegistry;
      const definitions = [
        cover,
        {
          ...cover,
          id: 'activity',
          when: ({ stats }: { stats: WrappedData['combined'] | null }) =>
            (stats?.sessions ?? 0) > 0,
        },
        {
          ...cover,
          id: 'chat',
          when: ({ recap }: { recap: WrappedData | null }) =>
            (recap?.claudeChat?.conversations ?? 0) > 0,
        },
        {
          ...cover,
          id: 'lineup',
          when: ({ recap }: { recap: WrappedData | null }) =>
            (recap?.agents.length ?? 0) > 1,
        },
        { ...cover, id: 'summary' },
      ];
      return recaps.map((recap) =>
        selectSlides(definitions, {
          recap,
          stats: recap?.combined ?? null,
          hideProjects: false,
          speed: 1,
        }).map(({ id }: { id: string }) => id),
      );
    },
    {
      registryUrl: '/src/slides/registry.ts',
      recaps: [
        null,
        single,
        { ...single, claudeChat },
        multi,
        { ...multi, claudeChat },
      ],
    },
  );

  expect(ids).toEqual([
    ['cover', 'summary'],
    ['cover', 'activity', 'summary'],
    ['cover', 'activity', 'chat', 'summary'],
    ['cover', 'activity', 'lineup', 'summary'],
    ['cover', 'activity', 'chat', 'lineup', 'summary'],
  ]);
});

test('opens Cover and Intro in both languages without browser errors', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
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
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(page.getByRole('main')).toHaveCSS('--palette-glow', '#c15f3c');
  const canvas = page.getByRole('img').and(page.locator('canvas'));
  const captureCanvasLabels = () =>
    canvas.evaluateHandle((element: HTMLCanvasElement) => {
      const context = element.getContext('2d');
      if (!context) throw new Error('Could not inspect canvas labels');
      const labels = new Set<string>();
      const fillText = context.fillText.bind(context);
      context.fillText = (text, x, y, width) => {
        if (context.globalAlpha > 0) labels.add(text);
        fillText(text, x, y, width);
      };
      return labels;
    });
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
  await expect(canvas).toHaveAccessibleName(`${id.title}. 2026. ${id.claude}`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const demoLabels = await captureCanvasLabels();
  await expect
    .poll(() => demoLabels.evaluate((labels) => [...labels]))
    .toEqual(expect.arrayContaining([id.title, '2026', id.claude, '1/22']));
  const previous = page.getByRole('button', { name: id.previousSlide });
  const next = page.getByRole('button', { name: id.nextSlide });
  await expect(previous).toBeDisabled();
  await demoLabels.evaluate((labels) => labels.clear());
  await next.tap();
  await expect(canvas).toHaveAccessibleName(
    id.introTitle.replaceAll('\n', ' '),
  );
  await expect(next).toBeEnabled();
  await expect
    .poll(() => demoLabels.evaluate((labels) => [...labels]))
    .toEqual(expect.arrayContaining([...id.introTitle.split('\n'), '2/22']));
  await previous.tap();
  await expect(canvas).toHaveAccessibleName(`${id.title}. 2026. ${id.claude}`);
  await demoLabels.dispose();

  await page.goto('/?demo&lang=en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(canvas).toHaveAccessibleName(`${en.title}. 2026. ${en.claude}`);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const demoStage = page.getByRole('group', { name: en.title });
  await demoStage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(en.introTitle);
  for (let position = 2; position < 12; position++) {
    await demoStage.press('ArrowRight');
  }
  await expect(canvas).toHaveAccessibleName('Prompt categories. Testing: 1');
  for (let position = 12; position < 18; position++) {
    await demoStage.press('ArrowRight');
  }
  await expect(canvas).toHaveAccessibleName(/^Estimated ranking\. Top 100%/);
  await demoStage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    'Sessions by interface. Terminal: 1',
  );
  await demoStage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(/^January\./);
  await demoStage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(/^Trading Cards/);
  await demoStage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(/^Summary\. 2026/);
  await expect(page.getByRole('button', { name: en.nextSlide })).toBeDisabled();

  const recap = await loadDemoRecap();
  let recapRequests = 0;
  await page.route('**/api/data?t=synthetic', (route) => {
    recapRequests += 1;
    return route.fulfill({
      json: {
        ...recap,
        agents: [{ agent: 'codex' }, { agent: 'claude' }],
        perAgent: { ...recap.perAgent, codex: recap.combined },
      },
    });
  });
  await page.goto('/?t=synthetic&demo=1&hideProjects=1&lang=en#story');
  await expect(page.getByRole('main')).toHaveCSS('--palette-glow', '#55575f');
  await expect(page.getByRole('main')).toHaveCSS(
    'background-image',
    /radial-gradient/u,
  );

  const drawnLabels = await captureCanvasLabels();
  const englishToggle = page.getByRole('button', { name: en.switchLanguage });
  const indonesianToggle = page.getByRole('button', {
    name: id.switchLanguage,
  });
  await englishToggle.focus();
  await page.keyboard.press('Space');
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(indonesianToggle).toBeFocused();
  await expect(page).toHaveURL(
    '/?t=synthetic&demo=1&hideProjects=1&lang=id#story',
  );
  await expect(canvas).toHaveAccessibleName(
    `${id.title}. 2026. ${id.codex} dan ${id.claude}`,
  );
  await expect
    .poll(() =>
      drawnLabels.evaluate(
        (labels, text) => labels.has(text),
        id.continuePrompt,
      ),
    )
    .toBe(true);

  await drawnLabels.evaluate((labels) => labels.clear());
  await indonesianToggle.tap();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(
    '/?t=synthetic&demo=1&hideProjects=1&lang=en#story',
  );
  await expect
    .poll(() =>
      drawnLabels.evaluate(
        (labels, text) => labels.has(text),
        en.continuePrompt,
      ),
    )
    .toBe(true);
  await drawnLabels.dispose();
  expect(recapRequests).toBe(1);

  expect(errors).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test('renders the same frame when seeking on either canvas type', async ({
  page,
}) => {
  await page.goto('/?demo');
  const frames = await page.evaluate(async ({ rendererUrl, paletteUrl }) => {
    const {
      createRenderer,
      stageWidth,
      stageHeight,
    }: typeof import('../../web/src/stage/renderer.ts') = await import(
      rendererUrl
    );
    const { getPalette }: typeof import('../../web/src/theme/palettes.ts') =
      await import(paletteUrl);
    const palette = getPalette('gemini', 2);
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
        renderer.renderFrame(time, draw, { mode: 0, palette });
        return Array.from(context.getImageData(27, 47, 1, 2).data);
      };

      try {
        return [sample(500), sample(0), sample(500)];
      } finally {
        renderer.dispose();
      }
    });
  }, renderModules);

  for (const [first, earlier, repeated] of frames) {
    expect(first?.[3]).toBe(255);
    expect(first?.slice(-4)).toEqual([255, 255, 255, 255]);
    expect(earlier?.slice(-4)).toEqual([0, 0, 0, 255]);
    expect(repeated).toEqual(first);
  }
  expect(frames[0]).toEqual(frames[1]);
});

test('renders five ASCII modes, deterministic morphs, grain, and both fallbacks', async ({
  page,
}) => {
  await page.goto('/?demo');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const results = await page.evaluate(async ({ rendererUrl, paletteUrl }) => {
    const { createRenderer }: typeof import('../../web/src/stage/renderer.ts') =
      await import(rendererUrl);
    const { getPalette }: typeof import('../../web/src/theme/palettes.ts') =
      await import(paletteUrl);
    const palettes = (['claude', 'codex', 'gemini'] as const).flatMap((agent) =>
      ([0, 1, 2] as const).map((variant) => getPalette(agent, variant)),
    );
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
          renderer.renderFrame(time, draw, {
            fromMode: 0,
            mode: 1,
            time: 400,
          });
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
        const paletteFrames = [...palettes, getPalette()].map((palette) => {
          renderer.renderFrame(0, draw, { mode: 0, time: 400, palette });
          return signature();
        });
        const stripe = context.getImageData(10, 160, 64, 1).data;
        return {
          attempts,
          modes,
          morph,
          reduced,
          later,
          paletteFrames,
          top: context.getImageData(90, 0, 1, 1).data[0],
          center: context.getImageData(90, 160, 1, 1).data[0],
          grainShades: new Set(stripe.filter((_, index) => index % 4 === 0))
            .size,
        };
      } finally {
        renderer?.dispose();
        Object.defineProperty(OffscreenCanvas.prototype, 'getContext', {
          value: getContext,
        });
      }
    });
  }, renderModules);

  expect(results.map(({ attempts }) => attempts)).toEqual([
    ['webgl2'],
    ['webgl2', 'webgl'],
    ['webgl2', 'webgl'],
  ]);
  for (const { modes, paletteFrames } of results) {
    expect(new Set(paletteFrames).size).toBe(9);
    expect(paletteFrames[0]).toBe(modes[0]);
    expect(paletteFrames.at(-1)).toBe(paletteFrames[0]);
  }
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
  expect(gradient?.grainShades).toBeGreaterThan(1);
});

test('draws localized status, progress, and a time-driven prompt on the export canvas', async ({
  page,
}) => {
  await page.goto('/?demo');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const results = await page.evaluate(
    async ({ chromeUrl, rendererUrl, paletteUrl, locales }) => {
      const { drawStoryFrame } = await import(chromeUrl);
      const { createRenderer, stageFont, stageWidth, stageHeight } =
        await import(rendererUrl);
      const { getPalette } = await import(paletteUrl);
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
      try {
        return locales.map(({ locale, messages, variant, accentRgb }) => {
          const palette = getPalette('gemini', variant);
          const accent = (x: number, y: number) => {
            const { data } = context.getImageData(x, y, 1, 1);
            return accentRgb.every((channel, index) => data[index] === channel);
          };
          const format = new Intl.NumberFormat(locale);
          context.font = `${stageFont}, ui-monospace, monospace`;
          const cursorX = Math.floor(
            128 + context.measureText(messages.continuePrompt).width,
          );
          const segmentX = Math.ceil(
            734 + (238 - context.measureText('1/2').width) / 2,
          );
          function frame(
            time: number,
            position: number,
            reducedMotion = false,
          ) {
            labels.length = 0;
            renderer.renderFrame(
              time,
              (
                scene: OffscreenCanvasRenderingContext2D,
                timestamp: number,
                activePalette: typeof palette,
              ) => {
                drawStoryFrame(scene, timestamp, {
                  draw: () => {},
                  palette: activePalette,
                  status: messages.coverStatus,
                  prompt:
                    position === 1
                      ? messages.continuePrompt
                      : messages.completePrompt,
                  position,
                  total: 2,
                  format,
                  reducedMotion,
                });
              },
              { mode: 0, palette },
            );
            return {
              labels: [...labels],
              nextSegment: accent(segmentX, 85),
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
      ...renderModules,
      locales: [
        { locale: 'en', messages: en, variant: 0, accentRgb: [143, 180, 255] },
        { locale: 'id', messages: id, variant: 1, accentRgb: [183, 155, 255] },
      ],
    },
  );

  for (const [index, messages] of [en, id].entries()) {
    expect(results[index]).toMatchObject({
      first: {
        labels: [messages.coverStatus, '1/2', '>', messages.continuePrompt],
        nextSegment: false,
        cursor: true,
      },
      hidden: false,
      again: true,
      reduced: true,
      last: {
        labels: [messages.coverStatus, '2/2', '>', messages.completePrompt],
        nextSegment: true,
      },
    });
  }
});

test('navigates, pauses, and changes playback speed with reduced motion support', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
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

  const recap = await loadDemoRecap();
  await page.evaluate(
    async ({ playerUrl, dictionaries, reactUrl, reactDomUrl, recap }) => {
      const { default: React } = await import(reactUrl);
      const { default: ReactDOM } = await import(reactDomUrl);
      const { Player } = await import(playerUrl);

      document.getElementById('root')?.remove();
      const mount = document.createElement('div');
      document.body.append(mount);
      function SyntheticPlayer() {
        const [language, setLanguage] = React.useState('en') as [
          'en' | 'id',
          (language: 'en' | 'id') => void,
        ];
        const [hideProjects, setHideProjects] = React.useState(false) as [
          boolean,
          (hide: boolean) => void,
        ];
        return React.createElement(Player, {
          language,
          messages: dictionaries[language],
          onLanguageToggle: () => setLanguage(language === 'en' ? 'id' : 'en'),
          onHideProjectsToggle: () => setHideProjects(!hideProjects),
          data: { recap, hideProjects },
          definitions: [
            { label: 'Synthetic first slide', paletteVariant: 0 },
            {
              label: 'Synthetic multi-agent slide',
              paletteVariant: 2,
              when: ({ recap }: { recap: WrappedData | null }) =>
                (recap?.agents.length ?? 0) > 1,
            },
            { label: 'Synthetic second slide', paletteVariant: 1 },
          ].map(({ label, paletteVariant, when }) => ({
            id: label,
            a11y: () => label,
            status: () => label,
            duration: 5000,
            shaderMode: 0,
            paletteVariant,
            energy: 0,
            when,
            draw: (
              {
                context,
                reducedMotion,
              }: {
                context: CanvasRenderingContext2D;
                reducedMotion: boolean;
              },
              time: number,
            ) => {
              context.canvas.dataset.elapsed = String(time);
              context.canvas.dataset.reducedMotion = String(reducedMotion);
            },
          })),
        });
      }
      ReactDOM.createRoot(mount).render(React.createElement(SyntheticPlayer));
    },
    {
      playerUrl: '/src/player/Player.tsx',
      dictionaries: { en, id },
      reactUrl,
      reactDomUrl,
      recap: {
        ...recap,
        agents: [{ agent: 'gemini' }],
        perAgent: { gemini: recap.combined },
      },
    },
  );

  const live = page.locator('[aria-live="polite"]');
  const stage = page.getByRole('group', { name: en.title });
  const canvas = page.locator('canvas');
  const previous = page.getByRole('button', { name: en.previousSlide });
  const next = page.getByRole('button', { name: en.nextSlide });
  const speed = (messages: typeof en | typeof id, value: string) =>
    page.getByRole('button', {
      name: `${messages.playbackSpeed}: ${value}×`,
      exact: true,
    });
  const readFrame = async () =>
    Number(await canvas.getAttribute('data-elapsed'));
  const advance = async (ms: number) => {
    await page.clock.runFor(ms);
    return readFrame();
  };
  await expect(live).toHaveText('Synthetic first slide');
  await expect(speed(en, '1')).toBeVisible();
  await expect(page.getByRole('main')).toHaveCSS('--palette-glow', '#3d7bff');
  await expect(previous).toBeDisabled();
  await next.tap();
  await expect(live).toHaveText('Synthetic second slide');
  await expect(page.getByRole('main')).toHaveCSS('--palette-glow', '#8f5cff');
  await expect
    .poll(() =>
      page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
        const x = Math.floor((91 * canvas.width) / 1080);
        const y = Math.floor((85 * canvas.height) / 1920);
        const pixel = canvas.getContext('2d')?.getImageData(x, y, 1, 1).data;
        return pixel && Array.from(pixel);
      }),
    )
    .toEqual([183, 155, 255, 255]);
  await expect(next).toBeDisabled();
  await page.keyboard.press('ArrowLeft');
  await expect(live).toHaveText('Synthetic first slide');
  await page.keyboard.press('ArrowRight');
  await expect(live).toHaveText('Synthetic second slide');

  await page.keyboard.press('Space');
  await page.clock.runFor(50);
  const pausedFrame = await readFrame();
  await speed(en, '1').tap();
  await expect(speed(en, '1.5')).toBeVisible();
  await speed(en, '1.5').tap();
  await expect(speed(en, '0.75')).toBeVisible();
  await speed(en, '0.75').tap();
  await speed(en, '1').tap();
  expect(await advance(160)).toBe(pausedFrame);
  await page.getByRole('button', { name: en.switchLanguage }).tap();
  await expect(page.getByRole('button', { name: id.nextSlide })).toBeDisabled();
  await expect(speed(id, '1.5')).toBeVisible();
  await expect(live).toHaveText('Synthetic second slide');
  await page.clock.runFor(150);
  expect(await readFrame()).toBe(pausedFrame);
  await page.getByRole('button', { name: id.switchLanguage }).tap();
  await page.getByRole('group', { name: en.title }).focus();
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

  const wallTime = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(wallTime + 2000);
  await speed(en, '1.5').press('Space');
  await speed(en, '0.75').press('Space');
  await expect(speed(en, '1')).toBeVisible();
  const atNormal = await advance(32);
  const beforeSlow = await advance(160);
  expect(beforeSlow - atNormal).toBe(160);

  await speed(en, '1').press('Enter');
  await speed(en, '1.5').press('Enter');
  await expect(speed(en, '0.75')).toBeVisible();
  const atSlow = await advance(16);
  expect(atSlow - beforeSlow).toBe(16);
  const beforePause = await advance(160);
  expect(beforePause - atSlow).toBe(120);

  await stage.press('Space');
  expect(await advance(160)).toBe(beforePause);
  await speed(en, '0.75').press('Space');
  await speed(en, '1').press('Space');
  await expect(speed(en, '1.5')).toBeVisible();
  expect(await advance(160)).toBe(beforePause);
  await stage.press('Space');
  expect(await advance(16)).toBe(beforePause);
  expect((await advance(160)) - beforePause).toBe(240);

  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await stage.press('ArrowRight');
  await expect(live).toHaveText('Synthetic second slide');
  await advance(16);
  const beforeReducedMotion = await advance(400);
  expect(beforeReducedMotion).toBe(600);

  const cursorColor = () =>
    canvas.evaluate((element: HTMLCanvasElement, prompt) => {
      const context = element.getContext('2d');
      if (!context) throw new Error('Missing 2D context');
      context.save();
      context.font =
        '600 35px "JetBrains Mono Variable", ui-monospace, monospace';
      const x = 134 + context.measureText(prompt).width;
      context.restore();
      const { data } = context.getImageData(
        Math.floor((x * element.width) / 1080),
        Math.floor((1814 * element.height) / 1920),
        1,
        1,
      );
      return Array.from(data);
    }, en.completePrompt);

  const hiddenCursor = await cursorColor();
  const visibleCursor = [183, 155, 255, 255];
  expect(hiddenCursor).not.toEqual(visibleCursor);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect((await advance(16)) - beforeReducedMotion).toBe(24);
  await expect(canvas).toHaveAttribute('data-reduced-motion', 'true');
  expect(await cursorColor()).toEqual(visibleCursor);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await advance(16);
  expect(await cursorColor()).toEqual(hiddenCursor);
});

test('renders the five core slides and answers the quiz by touch and keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  const recap = await scan(
    { range: { year: 2024, timeZone: 'UTC' }, agents: ['claude'], demo: true },
    { home: '', envVars: {} },
    () => {},
  );
  recap.combined.calendar[59] = 3;
  recap.combined.activeDays += 1;
  recap.combined.hourHistogram[9] = 3;
  recap.combined.hourHistogram[17] = 2;

  await page.route('**/api/data?t=leap', (route) =>
    route.fulfill({ json: recap }),
  );
  await page.goto('/?t=leap&lang=en');
  const canvas = page.getByRole('img');
  const stage = page.getByRole('group', { name: en.title });
  const frame = await canvas.evaluateHandle((element: HTMLCanvasElement) => {
    const context = element.getContext('2d');
    if (!context) throw new Error('Missing 2D context');
    const labels = new Set<string>();
    const activeCells = new Set<string>();
    const fillText = context.fillText.bind(context);
    const fillRect = context.fillRect.bind(context);
    context.fillText = (text, x, y, maxWidth) => {
      if (context.globalAlpha === 1) labels.add(text);
      fillText(text, x, y, maxWidth);
    };
    context.fillRect = (x, y, width, height) => {
      if (width === 24 && height === 18 && context.fillStyle === '#f0a07f') {
        activeCells.add(`${x},${y}`);
      }
      fillRect(x, y, width, height);
    };
    return { labels, activeCells };
  });
  const drawn = (label: string) =>
    expect
      .poll(() => frame.evaluate(({ labels }, key) => labels.has(key), label))
      .toBe(true);

  await stage.press('ArrowRight');
  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(/First prompt/);
  await drawn(recap.combined.firstPrompt?.text ?? '');
  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName('2 Active days');
  await drawn('2');
  await drawn('Dec');
  // 29 February 2024 sits in the fifth column and fifth row of February.
  await expect
    .poll(() => frame.evaluate(({ activeCells }) => activeCells.has('532,981')))
    .toBe(true);

  await stage.press('ArrowRight');
  const quiz = page.getByRole('group', { name: en.quizQuestion });
  await expect(quiz.getByRole('button')).toHaveCount(3);
  await quiz.getByRole('button', { name: '09:00' }).tap();
  await expect(canvas).toHaveAccessibleName('Not quite. Peak hour: 12:00.');
  await drawn('Not quite. Peak hour: 12:00.');
  await expect(quiz.getByRole('button', { name: '12:00' })).toBeDisabled();

  await stage.press('ArrowLeft');
  await stage.press('ArrowRight');
  const correct = quiz.getByRole('button', { name: '12:00' });
  await correct.press('Space');
  await expect(canvas).toHaveAccessibleName(
    'Correct! Your busiest hour was 12:00.',
  );
  await correct.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName('Total session time. 5 min');
  await drawn(en.hoursStatus);
  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    /Prompt words.*Less than 0.01 books/,
  );
  await drawn('Less than 0.01 books');
  await expect(page.getByRole('button', { name: en.nextSlide })).toBeEnabled();

  await page.getByRole('button', { name: en.switchLanguage }).tap();
  await expect(canvas).toHaveAccessibleName(
    /Kata dalam prompt.*Kurang dari 0,01 buku/,
  );
  await drawn('Kurang dari 0,01 buku');
  const stageId = page.getByRole('group', { name: id.title });
  await stageId.press('ArrowLeft');
  await drawn(id.hoursStatus);
  await stageId.press('ArrowLeft');
  await expect(canvas).toHaveAccessibleName(id.quizQuestion);
  const quizId = page.getByRole('group', { name: id.quizQuestion });
  await quizId.getByRole('button', { name: /^12[.:]00$/ }).press('Enter');
  await expect(canvas).toHaveAccessibleName(/^Betul!/);
  await stageId.press('ArrowLeft');
  await drawn(id.daysStatus);
  await stageId.press('ArrowLeft');
  await drawn(id.firstPromptStatus);
  await frame.dispose();
  expect(errors).toEqual([]);
});

test('skips missing stats and quiz ties in the real story navigation', async ({
  page,
}) => {
  const recap = await loadDemoRecap();
  const stats = {
    ...recap.combined,
    bigDay: undefined,
    valueUsd: undefined,
    topPercent: undefined,
    places: [],
    tokens: emptyTokenUsage,
    firstPrompt: undefined,
    activeDays: 0,
    sessions: 0,
    calendar: Array<number>(365).fill(0),
    hours: 0,
    promptsSent: 0,
    promptWords: 0,
    skills: [],
    tools: [],
    useCases: [],
    languages: [],
    models: [],
    projects: [],
    hourHistogram: Array<number>(24).fill(0),
  };
  await page.route('**/api/data?t=empty', (route) =>
    route.fulfill({ json: { ...recap, combined: stats } }),
  );
  await page.route('**/api/data?t=tie', (route) =>
    route.fulfill({
      json: {
        ...recap,
        combined: {
          ...stats,
          promptWords: 1,
          hourHistogram: stats.hourHistogram.map((_, hour) =>
            hour < 2 ? 1 : 0,
          ),
        },
      },
    }),
  );
  const next = page.getByRole('button', { name: en.nextSlide });
  await page.goto('/?t=empty&lang=en');
  await next.tap();
  await expect(page.getByRole('img')).toHaveAccessibleName(en.introTitle);
  await expect(next).toBeDisabled();
  await page.goto('/?t=tie&lang=en');
  await next.tap();
  await next.tap();
  await expect(page.getByRole('img')).toHaveAccessibleName(/Prompt words/);
  await next.tap();
  await expect(page.getByRole('img')).toHaveAccessibleName(
    'Activity by hour. Peak activity at 00:00 and 01:00',
  );
  await expect(next).toBeDisabled();
});

test('reveals ranked models and projects, masks project labels, and shows chat data only when present', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const recap = await scan(
    {
      range: { year: 2026, timeZone: 'Asia/Jakarta' },
      agents: ['claude'],
      demo: true,
      claudeExport: 'fixtures/claude/export.zip',
    },
    { home: '', envVars: {} },
    () => {},
  );
  const rank = (label: string, count: number) => ({ key: label, label, count });
  const combined = {
    ...recap.combined,
    bigDay: undefined,
    valueUsd: undefined,
    topPercent: undefined,
    places: [],
    tokens: emptyTokenUsage,
    firstPrompt: undefined,
    activeDays: 0,
    sessions: 0,
    hours: 0,
    promptsSent: 0,
    promptWords: 0,
    skills: [],
    tools: [],
    useCases: [],
    languages: [],
    hourHistogram: Array<number>(24).fill(0),
    models: [
      rank('Model Alpha', 3200),
      rank('Model Beta', 3200),
      rank('Model Gamma', 140),
      rank('Model Delta', 70),
    ],
    projects: Array.from({ length: 6 }, (_, index) =>
      rank(`Synthetic Project ${index + 1}`, 6 - index),
    ),
  };
  let rankingsRequests = 0;
  await page.route('**/api/data?t=rankings', (route) => {
    rankingsRequests++;
    return route.fulfill({ json: { ...recap, combined } });
  });
  await page.route('**/api/data?t=project-only', (route) =>
    route.fulfill({
      json: {
        ...recap,
        combined: { ...combined, models: [rank('Model Alpha', 0)] },
        claudeChat: { conversations: 0, messages: 0 },
      },
    }),
  );

  const canvas = page.getByRole('img');
  await page.goto('/?t=rankings&hideProjects=1&lang=en#story');
  const privacy = page.getByRole('checkbox', { name: en.hideProjects });
  const englishDownload = page.getByRole('button', {
    name: en.exportTitle,
    exact: true,
  });
  await englishDownload.click();
  await expect(privacy).toBeChecked();
  await page.getByRole('button', { name: en.exportClose }).click();
  await expect(canvas).toBeVisible();
  const labels = await canvas.evaluateHandle((element: HTMLCanvasElement) => {
    const context = element.getContext('2d');
    if (!context) throw new Error('Missing 2D context');
    const labels = new Set<string>();
    const fillText = context.fillText.bind(context);
    context.fillText = (text, x, y, maxWidth) => {
      if (context.globalAlpha === 1) labels.add(text);
      fillText(text, x, y, maxWidth);
    };
    return labels;
  });
  const drawn = (label: string) =>
    expect
      .poll(() => labels.evaluate((text, key) => text.has(key), label))
      .toBe(true);
  const stage = page.getByRole('group', { name: en.title });
  await stage.press('ArrowRight');
  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(en.modelTeaseTitle);
  await expect
    .poll(() =>
      labels.evaluate((text) =>
        [...text].some((line) => line.endsWith('most?')),
      ),
    )
    .toBe(true);

  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    'Assistant messages by model. Model Alpha: 3,200. Model Beta: 3,200. Model Gamma: 140. First place is tied',
  );
  await drawn(en.modelTie);

  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    'Sessions by project. project-01: 6. project-02: 5. project-03: 4. project-04: 3. project-05: 2',
  );
  await drawn('project-05');
  expect(
    await labels.evaluate((text) =>
      [...text].some((label) => label.includes('Synthetic Project')),
    ),
  ).toBe(false);
  await englishDownload.click();
  await privacy.uncheck();
  await expect(privacy).not.toBeChecked();
  await page.getByRole('button', { name: en.exportClose }).click();
  await expect(page).toHaveURL('/?t=rankings&lang=en#story');
  await expect(canvas).toHaveAccessibleName(
    /^Sessions by project\. Synthetic Project 1: 6/,
  );
  await drawn('Synthetic Project 1');

  await page.getByRole('button', { name: en.switchLanguage }).tap();
  const indonesianDownload = page.getByRole('button', {
    name: id.exportTitle,
    exact: true,
  });
  const privacyId = page.getByRole('checkbox', { name: id.hideProjects });
  await indonesianDownload.click();
  await expect(privacyId).not.toBeChecked();
  await privacyId.check();
  await expect(privacyId).toBeChecked();
  await page.getByRole('button', { name: id.exportClose }).click();
  await expect(page).toHaveURL('/?t=rankings&lang=id&hideProjects=1#story');
  await expect(canvas).toHaveAccessibleName(
    /^Sesi per project\. project-01: 6/,
  );
  await labels.evaluate((text) => text.clear());
  await drawn('project-01');
  await drawn(id.projectsTitle);
  expect(
    await labels.evaluate((text) =>
      [...text].some((label) => label.includes('Synthetic Project')),
    ),
  ).toBe(false);
  expect(rankingsRequests).toBe(1);

  await page.getByRole('group', { name: id.title }).press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    'Chat Claude.ai. Percakapan: 2. Pesan: 2',
  );
  await drawn(id.chatMessages);
  await page.getByRole('group', { name: id.title }).press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(/^Rekap.*Model Alpha: 3\.200/);
  await expect(page.getByRole('button', { name: id.nextSlide })).toBeDisabled();
  await labels.dispose();
  await page.reload();
  await indonesianDownload.click();
  await expect(privacyId).toBeChecked();
  await page.getByRole('button', { name: id.exportClose }).click();
  expect(rankingsRequests).toBe(2);
  const stageId = page.getByRole('group', { name: id.title });
  for (let index = 0; index < 4; index++) await stageId.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    /^Sesi per project\. project-01: 6/,
  );

  await page.goto('/?t=project-only&lang=en');
  const next = page.getByRole('button', { name: en.nextSlide });
  await next.tap();
  await next.tap();
  await expect(canvas).toHaveAccessibleName(
    /^Sessions by project\. Synthetic Project 1: 6/,
  );
  await englishDownload.click();
  await expect(privacy).not.toBeChecked();
  await page.getByRole('button', { name: en.exportClose }).click();
  await expect(next).toBeDisabled();
});

test('renders skills, tool calls, prompt categories, and language references in registry order', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const recap = await loadDemoRecap();
  const rank = (key: string, label: string, count: number) => ({
    key,
    label,
    count,
  });
  const combined = {
    ...recap.combined,
    bigDay: undefined,
    valueUsd: undefined,
    topPercent: undefined,
    places: [],
    tokens: emptyTokenUsage,
    firstPrompt: undefined,
    activeDays: 0,
    sessions: 0,
    hours: 0,
    promptsSent: 0,
    promptWords: 0,
    hourHistogram: Array<number>(24).fill(0),
    models: [],
    projects: [],
    skills: [rank('review', 'review', 4)],
    tools: ['Bash', 'Edit', 'Read', 'Grep', 'Glob', 'Write'].map(
      (name, index) => rank(name, name, 6 - index),
    ),
    useCases: [
      rank('bug', 'Bug', 16),
      rank('test', 'Test', 4),
      rank('docs', 'Docs', 1),
    ],
    languages: [
      rank('typescript', 'TypeScript', 3),
      rank('python', 'Python', 1),
    ],
  };
  await page.route('**/api/data?t=work', (route) =>
    route.fulfill({ json: { ...recap, combined } }),
  );
  await page.route('**/api/data?t=empty-categories', (route) =>
    route.fulfill({
      json: {
        ...recap,
        combined: { ...combined, useCases: [rank('bug', 'Bug', 0)] },
      },
    }),
  );
  await page.goto('/?t=work&lang=en');

  const canvas = page.getByRole('img');
  const captured = await canvas.evaluateHandle((element: HTMLCanvasElement) => {
    const context = element.getContext('2d');
    if (!context) throw new Error('Missing 2D context');
    const labels = new Set<string>();
    const circles = new Map<string, { x: number; y: number; radius: number }>();
    const fillText = context.fillText.bind(context);
    const arc = context.arc.bind(context);
    context.fillText = (text, x, y, width) => {
      if (context.globalAlpha === 1) labels.add(text);
      fillText(text, x, y, width);
    };
    context.arc = (x, y, radius, start, end, anticlockwise) => {
      if (context.globalAlpha === 1 && y > 570 && y < 1090) {
        circles.set(`${x},${y}`, { x, y, radius });
      }
      arc(x, y, radius, start, end, anticlockwise);
    };
    return { labels, circles };
  });
  const drawn = (label: string) =>
    expect
      .poll(() =>
        captured.evaluate(({ labels }, text) => labels.has(text), label),
      )
      .toBe(true);

  const next = page.getByRole('button', { name: en.nextSlide });
  await next.tap();
  await next.tap();
  await expect(canvas).toHaveAccessibleName('Most-used skills. review: 4');
  await drawn('review');
  await next.tap();
  await expect(canvas).toHaveAccessibleName(
    'Tool calls. Bash: 6. Edit: 5. Read: 4. Grep: 3. Glob: 2',
  );
  await drawn('Glob');

  await next.tap();
  await expect(canvas).toHaveAccessibleName(
    'Prompt categories. Bug fixes: 16. Testing: 4. Documentation: 1',
  );
  await drawn('Documentation');
  const circles = await captured.evaluate(({ circles }) => [
    ...circles.values(),
  ]);
  const [largest, middle, smallest] = circles;
  expect(circles).toHaveLength(3);
  expect(largest!.radius / middle!.radius).toBeCloseTo(2);
  expect(middle!.radius / smallest!.radius).toBeCloseTo(2);
  for (const [index, circle] of circles.entries()) {
    expect(circle.x - circle.radius).toBeGreaterThanOrEqual(99);
    expect(circle.x + circle.radius).toBeLessThanOrEqual(981);
    for (const other of circles.slice(index + 1)) {
      expect(
        Math.hypot(circle.x - other.x, circle.y - other.y),
      ).toBeGreaterThanOrEqual(circle.radius + other.radius);
    }
  }

  await page.getByRole('button', { name: en.switchLanguage }).tap();
  await expect(canvas).toHaveAccessibleName(
    'Kategori prompt. Perbaikan bug: 16. Pengujian: 4. Dokumentasi: 1',
  );
  await drawn('Dokumentasi');
  const nextId = page.getByRole('button', { name: id.nextSlide });
  await nextId.tap();
  await expect(canvas).toHaveAccessibleName(
    'Referensi file per bahasa. TypeScript: 3. Python: 1',
  );
  await drawn('TypeScript');
  await nextId.tap();
  await expect(canvas).toHaveAccessibleName(/Rekap.*Skill teratas\. review: 4/);
  await expect(nextId).toBeDisabled();
  await captured.dispose();

  await page.goto('/?t=empty-categories&lang=en');
  for (let index = 0; index < 4; index++) await next.tap();
  await expect(canvas).toHaveAccessibleName(
    'File references by language. TypeScript: 3. Python: 1',
  );
  await next.tap();
  await expect(canvas).toHaveAccessibleName(/Summary.*Top skills\. review: 4/);
  await expect(next).toBeDisabled();
});

test('shows activity and token estimates in registry order in both languages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const demo = await loadDemoRecap();
  const tokens = {
    input: 4000,
    output: 1000,
    cacheRead: 3000,
    cacheWrite: 2000,
    reasoning: 250,
  };
  const blank: WrappedData['combined'] = {
    ...demo.combined,
    firstPrompt: undefined,
    activeDays: 0,
    sessions: 0,
    calendar: Array<number>(366).fill(0),
    hours: 0,
    promptsSent: 0,
    promptWords: 0,
    hourHistogram: Array<number>(24).fill(0),
    models: [],
    projects: [],
    skills: [],
    tools: [],
    useCases: [],
    languages: [],
    bigDay: undefined,
    tokens: emptyTokenUsage,
    valueUsd: undefined,
    topPercent: undefined,
    places: [],
  };
  const combined: WrappedData['combined'] = {
    ...blank,
    hourHistogram: blank.hourHistogram.map((_, hour) =>
      hour === 0 || hour === 23 ? 10 : hour === 6 ? 5 : 0,
    ),
    bigDay: { date: '2024-02-29', events: 1250 },
    tokens,
    valueUsd: { amount: 0.004, pricingDate: '2026-12-04' },
    topPercent: { percent: 5 },
  };
  const recap = { ...demo, year: 2024, combined };
  const zero = {
    ...blank,
    bigDay: { date: '2024-02-29', events: 0 },
    valueUsd: { amount: 0, pricingDate: '2026-12-04' },
  };
  for (const [key, stats] of Object.entries({
    annual: combined,
    zero,
    unpriced: { ...blank, tokens },
  })) {
    await page.route(`**/api/data?t=${key}`, (route) =>
      route.fulfill({ json: { ...recap, combined: stats } }),
    );
  }
  const canvas = page.getByRole('img');
  for (const lang of ['en', 'id'] as const) {
    const next = page.getByRole('button', {
      name: lang === 'en' ? en.nextSlide : id.nextSlide,
    });
    await page.goto(`/?t=annual&lang=${lang}`);
    await next.tap();
    const names =
      lang === 'en'
        ? [
            /^Activity by hour\. Peak activity at 00:00 and 23:00$/,
            /^Busiest day\. February 29, 2024\. 1,250 events$/,
            /Of which reasoning: 250.*Total tokens: 10,000$/,
            /Estimated API value\. < USD\s0\.01\. API rates as of December 4, 2026$/,
            /^Estimated ranking\. Top 5%\. Based on a synthetic active-days benchmark$/,
          ]
        : [
            /^Aktivitas per jam\. Aktivitas tertinggi pukul 00[.:]00 dan 23[.:]00$/,
            /^Hari tersibuk\. 29 Februari 2024\. 1\.250 aktivitas$/,
            /Termasuk penalaran: 250.*Total token: 10\.000$/,
            /Perkiraan nilai API\. < USD\s0,01\. Tarif API per 4 Desember 2026$/,
            /^Perkiraan peringkat\. Top 5%\. Berdasarkan tolok ukur sintetis hari aktif$/,
          ];
    for (const name of names) {
      await next.tap();
      await expect(canvas).toHaveAccessibleName(name);
    }
    await expect(next).toBeDisabled();
  }

  const frames = await page.evaluate(
    async ({ combined, registryUrl, paletteUrl, i18nUrl, labels }) => {
      const { slideRegistry } = await import(registryUrl);
      const { getPalette } = await import(paletteUrl);
      const { id } = await import(i18nUrl);
      const slideIds = ['clock', 'big-day', 'receipts', 'value', 'top-percent'];
      return slideRegistry
        .filter(({ id }: { id: string }) => slideIds.includes(id))
        .map((slide: (typeof slideRegistry)[number], index: number) => {
          const context = new OffscreenCanvas(1080, 1920).getContext('2d')!;
          const palette = getPalette('claude', slide.paletteVariant);
          const render = (time: number, reducedMotion: boolean) => {
            const text: string[] = [];
            const bars: number[] = [];
            const moveTo = context.moveTo.bind(context);
            const lineTo = context.lineTo.bind(context);
            let startX = 0;
            let startY = 0;
            context.moveTo = (x, y) => {
              startX = x;
              startY = y;
              moveTo(x, y);
            };
            context.lineTo = (x, y) => {
              if (context.lineWidth >= 15)
                bars.push(Math.hypot(x - startX, y - startY));
              lineTo(x, y);
            };
            context.fillText = (value) => {
              if (context.globalAlpha === 1) text.push(value);
            };
            slide.draw({ context, palette, reducedMotion }, time, {
              data: {
                stats: combined,
                recap: null,
                hideProjects: false,
                speed: 1,
              },
              locale: 'id',
              t: (key: keyof typeof id) => id[key],
            });
            context.moveTo = moveTo;
            context.lineTo = lineTo;
            return { text, bars };
          };
          const first = render(0, true);
          return {
            first,
            final: render(3500, false),
            hasValue: first.text.includes(labels[index] ?? ''),
          };
        });
    },
    {
      combined,
      registryUrl: '/src/slides/registry.ts',
      paletteUrl: renderModules.paletteUrl,
      i18nUrl: '/src/i18n/id.ts',
      labels: [
        '00',
        '1.250',
        'Total token: 10.000',
        '< USD\u00a00,01',
        'Top 5%',
      ],
    },
  );
  expect(frames).toHaveLength(5);
  for (const frame of frames) {
    expect(frame.first).toEqual(frame.final);
    expect(frame.hasValue).toBe(true);
  }
  expect(frames[0].first.bars).toHaveLength(3);
  expect(frames[0].first.bars[0] / frames[0].first.bars[1]).toBeCloseTo(2);
  expect(frames[0].first.bars[2]).toBeCloseTo(frames[0].first.bars[0]);
  expect(frames[1].final.text).toContain(id.bigDayUnit);

  const next = page.getByRole('button', { name: en.nextSlide });
  await page.goto('/?t=zero&lang=en');
  await next.tap();
  await expect(canvas).toHaveAccessibleName(en.introTitle);
  await expect(next).toBeDisabled();
  await page.goto('/?t=unpriced&lang=en');
  await next.tap();
  await next.tap();
  await expect(canvas).toHaveAccessibleName(
    /Token receipt.*Total tokens: 10,000$/,
  );
  await expect(next).toBeDisabled();
  expect(errors).toEqual([]);
});

test('reveals the persona and downloads a localized Summary card', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const demo = await loadDemoRecap();
  const base = { agent: 'claude' as const, sessionId: 'dev-age-fixture' };
  const politePrompt =
    'Tolong uraikan bagaimana contoh sintetis ini bekerja dan jelaskan semua langkahnya secara lengkap dari awal sampai akhir agar orang baru bisa mengikuti setiap bagian tanpa harus bertanya lagi tentang konteks sebelumnya.';
  const {
    combined: { devAge },
  } = aggregateYear(
    [
      ...[0, 1, 2].map((minute) => ({
        ...base,
        kind: 'user_prompt' as const,
        ts: `2026-06-15T03:0${minute}:00Z`,
        text: politePrompt,
      })),
      {
        ...base,
        kind: 'tool_call',
        toolName: 'Bash',
        usedClassicTool: true,
        ts: '2026-06-15T03:03:00Z',
      },
    ],
    { year: 2026, timeZone: 'Asia/Jakarta' },
  );
  const combined: WrappedData['combined'] = {
    ...demo.combined,
    cards: [],
    firstPrompt: undefined,
    activeDays: 32,
    hourHistogram: Array<number>(24).fill(0),
    sessions: 1234,
    hours: 438.5,
    promptsSent: 15321,
    promptWords: 0,
    models: [10, 8, 6, 4].map((count, index) => ({
      key: `model-${index}`,
      label: `Test Model ${index + 1}`,
      count,
    })),
    projects: [
      { key: 'private', label: 'Synthetic private project', count: 4 },
    ],
    skills: [7, 5, 3, 1].map((count, index) => ({
      key: `skill-${index}`,
      label: `review-${index + 1}`,
      count,
    })),
    tools: [],
    languages: [],
    useCases: [],
    bigDay: undefined,
    tokens: emptyTokenUsage,
    valueUsd: undefined,
    topPercent: undefined,
    places: [],
    persona: { code: 'EDLQ' },
    devAge,
  };
  await page.route('**/api/data?t=persona', (route) =>
    route.fulfill({ json: { ...demo, combined } }),
  );
  await page.goto('/?t=persona&lang=en');
  const stage = page.getByRole('group', { name: en.title });
  const canvas = page.getByRole('img');
  const calls = await canvas.evaluateHandle((element: HTMLCanvasElement) => {
    const liveText = new Map<string, { x: number; y: number }>();
    const exportedText: string[] = [];
    const exportedPositions = new Map<string, { x: number; y: number }>();
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, width) {
      if (this.canvas === element) liveText.set(text, { x, y });
      if (!this.canvas.isConnected && this.canvas.width === 1080) {
        exportedText.push(text);
        exportedPositions.set(text, { x, y });
      }
      fillText.call(this, text, x, y, width);
    };
    return { liveText, exportedText, exportedPositions };
  });

  for (let index = 0; index < 8; index++) await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(en.personaTeaseTitle);
  await expect(
    page.getByRole('button', { name: en.summaryDownload }),
  ).toHaveCount(0);
  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    /Your coding persona\. EDLQ\. The Daylight Navigator.*E · Explorer.*D · Delegator.*L · Lark.*Q · Quick/,
  );
  await page.getByRole('button', { name: en.switchLanguage }).tap();
  await expect(canvas).toHaveAccessibleName(
    /Persona ngodingmu\. EDLQ\. Pemandu Siang.*E · Explorer.*D · Delegator.*L · Lark.*Q · Quick/,
  );
  await page.getByRole('button', { name: id.switchLanguage }).tap();
  await expect
    .poll(() => calls.evaluate(({ liveText }) => liveText.has('EDLQ')))
    .toBe(true);
  const [explorer, delegator, lark, quick] = await calls.evaluate(
    ({ liveText }) =>
      ['Explorer', 'Delegator', 'Lark', 'Quick'].map((name) =>
        liveText.get(name),
      ),
  );
  expect(explorer!.x).toBeLessThan(delegator!.x);
  expect(explorer!.y).toBe(delegator!.y);
  expect(lark!.x).toBe(explorer!.x);
  expect(quick!.x).toBe(delegator!.x);
  expect(lark!.y).toBe(quick!.y);
  expect(lark!.y).toBeGreaterThan(explorer!.y);
  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    `Dev age: 95. ${en.devAgeClassicTools} ${en.devAgeDisclaimer}`,
  );
  await expect
    .poll(() => calls.evaluate(({ liveText }) => liveText.has('95')))
    .toBe(true);
  await page.getByRole('button', { name: en.switchLanguage }).tap();
  await expect(canvas).toHaveAccessibleName(
    `Umur dev: 95. ${id.devAgeClassicTools} ${id.devAgeDisclaimer}`,
  );
  await expect
    .poll(() =>
      calls.evaluate(
        ({ liveText }, reason) => liveText.has(reason),
        id.devAgeClassicTools,
      ),
    )
    .toBe(true);
  await page.getByRole('button', { name: id.switchLanguage }).tap();
  await stage.press('ArrowRight');
  await stage.press('ArrowRight');

  for (const [messages, heading, sessions] of [
    [en, 'Summary 2026', 'Sessions: 1,234'],
    [id, 'Rekap 2026', 'Sesi: 1.234'],
  ] as const) {
    const name = await canvas.getAttribute('aria-label');
    expect(name).toContain(sessions);
    expect(name).toContain(messages.summaryPrompts);
    expect(name).toContain(
      messages.summaryTimeWith.replace('{agent}', 'Claude Code'),
    );
    expect(name).toContain(messages.summaryModels);
    expect(name).toContain(messages.summarySkills);
    expect(name).toContain('review-3: 3');
    expect(name).not.toContain('review-4');
    expect(name).toContain('Test Model 3: 6');
    expect(name).not.toContain('Test Model 4');
    expect(name).not.toContain('Synthetic private project');
    expect(name).toContain(`${messages.devAgeTitle}: 95`);
    expect(name).not.toContain(messages.devAgeDisclaimer);
    expect(name).toContain(messages.personaDelegateShort);
    expect(name).toContain(messages.summaryPresentedBy);
    await expect(
      page.getByRole('button', { name: messages.nextSlide }),
    ).toBeDisabled();

    await calls.evaluate(({ exportedText, exportedPositions }) => {
      exportedText.length = 0;
      exportedPositions.clear();
    });
    await page
      .getByRole('button', { name: messages.exportTitle, exact: true })
      .click();
    const dialog = page.getByRole('dialog', { name: messages.exportTitle });
    const downloadPromise = page.waitForEvent('download');
    await dialog
      .getByRole('button', { name: messages.exportDownload, exact: true })
      .press('Enter');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(
      'agents-wrapped-2026-claude-summary.png',
    );
    const bytes = await readFile(await download.path());
    expect(bytes.subarray(0, 8)).toEqual(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    );
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([
      1080, 1920,
    ]);
    const exported = await calls.evaluate(({ exportedText }) => exportedText);
    expect(exported).toEqual(
      expect.arrayContaining([
        heading,
        'EDLQ',
        messages.personaDayNavigator,
        'E · Explorer',
        messages.personaExploreShort,
        'D · Delegator',
        messages.personaDelegateShort,
        'L · Lark',
        messages.personaDayShort,
        'Q · Quick',
        messages.personaQuickShort,
        'Test Model 3',
        'review-3',
        messages === en ? '15,321' : '15.321',
        messages.summaryModels,
        messages.summarySkills,
        'npx @prunelabsco/agents-wrapped',
        messages.summaryPresentedBy,
      ]),
    );
    expect(exported).not.toContain('Test Model 4');
    expect(exported).not.toContain('Synthetic private project');
    expect(exported).not.toContain(messages.devAgeDisclaimer);
    const [time, sessionsCell, prompts, days, rankings] = await calls.evaluate(
      ({ exportedPositions }, labels) =>
        labels.map((label) => exportedPositions.get(label)),
      [
        messages === en ? '438.5 hr' : '438,5 j',
        messages === en ? '1,234' : '1.234',
        messages === en ? '15,321' : '15.321',
        '32',
        messages.summaryModels,
      ],
    );
    expect(time!.x).toBeLessThan(sessionsCell!.x);
    expect(time!.y).toBe(sessionsCell!.y);
    expect(prompts!.x).toBe(time!.x);
    expect(days!.x).toBe(sessionsCell!.x);
    expect(prompts!.y).toBe(days!.y);
    expect(prompts!.y).toBeGreaterThan(time!.y);
    expect(rankings!.y).toBeGreaterThan(prompts!.y);
    await dialog.getByRole('button', { name: messages.exportClose }).click();
    if (messages === en)
      await page.getByRole('button', { name: en.switchLanguage }).tap();
  }
});

test('renders all observed coding interfaces and skips empty or zero counts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const demo = await loadDemoRecap();
  const entrypoints = [
    'cli',
    'cli',
    'cli',
    'claude-desktop',
    'claude-desktop',
    'claude-desktop',
    'claude-vscode',
    'claude-vscode',
    'synthetic-client',
    'synthetic-client',
    'intellij',
    'sdk-ts',
    'browser',
    undefined,
  ];
  const {
    combined: { places },
  } = aggregateYear(
    entrypoints.map((entrypoint, index) => ({
      agent: 'claude',
      kind: 'session_start',
      entrypoint,
      sessionId: `fixture-${index}`,
      ts: '2026-06-15T12:00:00Z',
    })),
    { year: 2026, timeZone: 'UTC' },
  );
  const blank: WrappedData['combined'] = {
    ...demo.combined,
    cards: [],
    firstPrompt: undefined,
    activeDays: 0,
    sessions: 0,
    hours: 0,
    promptsSent: 0,
    promptWords: 0,
    hourHistogram: Array<number>(24).fill(0),
    bigDay: undefined,
    models: [],
    projects: [],
    skills: [],
    tools: [],
    useCases: [],
    languages: [],
    tokens: emptyTokenUsage,
    valueUsd: undefined,
    topPercent: undefined,
    places: [],
  };

  for (const [token, stats] of Object.entries({
    places: { ...blank, places, sessions: entrypoints.length },
    'no-places': blank,
    'zero-places': {
      ...blank,
      places: [{ key: 'terminal', label: 'Terminal', count: 0 }],
    },
  })) {
    await page.route(`**/api/data?t=${token}`, (route) =>
      route.fulfill({ json: { ...demo, combined: stats } }),
    );
  }

  await page.goto('/?t=places&lang=en');
  const stage = page.getByRole('group', { name: en.title });
  const canvas = page.getByRole('img');
  await stage.press('ArrowRight');
  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    'Sessions by interface. Desktop app: 3. Terminal: 3. Other: 2. VS Code: 2. JetBrains: 1. SDK: 1. Web: 1',
  );

  await page.getByRole('button', { name: en.switchLanguage }).tap();
  await expect(canvas).toHaveAccessibleName(
    'Sesi per antarmuka. Aplikasi desktop: 3. Terminal: 3. Lainnya: 2. VS Code: 2. JetBrains: 1. SDK: 1. Web: 1',
  );

  const { reduced, initial, settled } = await page.evaluate(
    async ({ places, slideUrl, paletteUrl, i18nUrl }) => {
      const { codingPlaceSlide } = await import(slideUrl);
      const { getPalette } = await import(paletteUrl);
      const { id } = await import(i18nUrl);
      const palette = getPalette('claude', codingPlaceSlide.paletteVariant);
      function chart(time: number, reducedMotion: boolean) {
        const context = new OffscreenCanvas(1080, 1920).getContext('2d')!;
        const bars: number[] = [];
        const text: string[] = [];
        context.fillRect = (_x, _y, width, height) => {
          if (height === 14 && context.fillStyle !== palette.colors[1])
            bars.push(width);
        };
        context.fillText = (value) => text.push(value);
        codingPlaceSlide.draw({ context, palette, reducedMotion }, time, {
          data: {
            stats: { places },
            recap: null,
            hideProjects: false,
            speed: 1,
          },
          locale: 'id',
          t: (key: keyof typeof id) => id[key],
        });
        return { bars, text };
      }
      return {
        reduced: chart(0, true),
        initial: chart(0, false),
        settled: chart(1200, false),
      };
    },
    {
      places,
      slideUrl: '/src/slides/new/CodingPlace.ts',
      paletteUrl: renderModules.paletteUrl,
      i18nUrl: '/src/i18n/id.ts',
    },
  );
  expect(reduced).toEqual(settled);
  expect(reduced.text).toEqual(
    expect.arrayContaining(['Aplikasi desktop', 'Lainnya', 'Web']),
  );
  expect(initial.bars).toEqual(Array<number>(7).fill(0));
  expect(
    reduced.bars.map((width) => Math.round((width * 3) / reduced.bars[0]!)),
  ).toEqual([3, 3, 2, 2, 1, 1, 1]);

  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(/^Rekap\. 2026/);

  for (const token of ['no-places', 'zero-places']) {
    await page.goto(`/?t=${token}&lang=en`);
    await stage.press('ArrowRight');
    await expect(canvas).toHaveAccessibleName(en.introTitle);
    await expect(
      page.getByRole('button', { name: en.nextSlide }),
    ).toBeDisabled();
  }
});

test('selects all twelve months with localized partial coverage', async ({
  page,
}) => {
  const recap = await loadDemoRecap();
  await page.route('**/api/data?t=months', (route) =>
    route.fulfill({
      json: { ...recap, diagnostics: { ...recap.diagnostics, partial: true } },
    }),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?t=months&lang=en');
  const stage = page.getByRole('group', { name: en.title, exact: true });
  await expect(page.getByRole('img')).toHaveAccessibleName(/^Agents Wrapped/);
  const months = page.getByRole('group', { name: en.timeMachineTitle });
  for (let index = 0; index < 25 && !(await months.count()); index++)
    await stage.press('ArrowRight');
  await expect(months.getByRole('button')).toHaveCount(12);
  await months.getByRole('button', { name: 'June' }).press('Enter');
  await expect(page.getByRole('img')).toHaveAccessibleName(
    /June.*4 events.*available records/,
  );
  await months.getByRole('button', { name: 'December' }).tap();
  await expect(page.getByRole('img')).toHaveAccessibleName(
    /December.*No activity recorded/,
  );
  await page.getByRole('button', { name: en.switchLanguage }).tap();
  await expect(page.getByRole('img')).toHaveAccessibleName(
    /Desember.*riwayat yang tersedia/,
  );
});

test('reveals the same fictional Agent Twin in both languages', async ({
  page,
}) => {
  const recap = await loadDemoRecap();
  await page.route('**/api/data?t=twin', (route) =>
    route.fulfill({
      json: {
        ...recap,
        combined: { ...recap.combined, twin: { id: 'dawnArchitect' } },
      },
    }),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?t=twin&lang=en');
  const stage = page.getByRole('group', { name: en.title, exact: true });
  const canvas = page.getByRole('img');
  await expect(canvas).toHaveAccessibleName(/^Agents Wrapped/);
  for (
    let index = 0;
    index < 25 &&
    !(await canvas.getAttribute('aria-label'))?.includes(en.twinTitle);
    index++
  )
    await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    /Dawn Architect.*Fictional developer archetype/,
  );
  await page.getByRole('button', { name: en.switchLanguage }).tap();
  await expect(canvas).toHaveAccessibleName(
    /Arsitek Subuh.*Arketipe developer fiktif/,
  );
});

test('selects and downloads a model trading card in both languages', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?demo&lang=en');
  const stage = page.getByRole('group', { name: en.title, exact: true });
  const cards = page.getByRole('group', { name: en.cardsTitle });
  await expect(page.getByRole('img')).toHaveAccessibleName(/^Agents Wrapped/);
  for (let index = 0; index < 27 && !(await cards.count()); index++)
    await stage.press('ArrowRight');
  const model = cards.getByRole('button', { name: /Sonnet/ });
  await model.press('Enter');
  await expect(model).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('img')).toHaveAccessibleName(
    /Sonnet.*Tokens.*1,640/,
  );
  await page.getByRole('button', { name: en.switchLanguage }).tap();
  await page.getByRole('button', { name: id.exportTitle, exact: true }).tap();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page
      .getByRole('dialog')
      .getByRole('button', { name: id.exportDownload, exact: true })
      .tap(),
  ]);
  expect(download.suggestedFilename()).toBe(
    'agents-wrapped-2026-claude-card-claude-2.png',
  );
  const file = await download.path();
  if (!file) throw new Error('Missing download');
  const png = await readFile(file);
  expect(png.readUInt32BE(16)).toBe(1080);
  expect(png.readUInt32BE(20)).toBe(1920);
});
