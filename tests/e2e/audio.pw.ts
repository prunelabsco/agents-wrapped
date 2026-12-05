import { expect, test } from '@playwright/test';

test('generates local music and respects the viewer sound control', async ({
  page,
}) => {
  await page.goto('/?demo&lang=en&mute');
  const sound = page.getByRole('button', { name: 'Sound', exact: true });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');

  const samples = await page.evaluate(async (url) => {
    const { scheduleBeat, musicSeed } = await import(url);
    const context = new OfflineAudioContext(1, 24000, 48000);
    const seed = musicSeed(2026, 'demo');
    scheduleBeat(context.destination, { id: 'demo', energy: 4 }, seed, 0, 0, 1);
    const audio = await context.startRendering();
    return audio
      .getChannelData(0)
      .slice(0, 2000)
      .some((value) => Math.abs(value) > 0.01);
  }, '/src/audio/music.ts');
  expect(samples).toBe(true);
});

test('hands bass energy to the shader and removes the impact in reduced motion', async ({
  page,
}) => {
  await page.goto('/?demo&mute');
  const fields = await page.evaluate(async (url) => {
    const { createEnergyReader, timedReaction } = await import(url);
    const fakeAnalyser = {
      frequencyBinCount: 8,
      getByteFrequencyData(bins: Uint8Array) {
        bins.fill(200);
      },
    };
    const energy = createEnergyReader(fakeAnalyser)();
    const slide = { id: 'demo', energy: 4, cue: 'impact' };
    return {
      start: timedReaction(slide, 0, false, energy),
      reduced: timedReaction(slide, 0, true, energy),
      finished: timedReaction(slide, 400, false),
    };
  }, '/src/audio/analyser.ts');
  expect(fields.start.energy).toBeGreaterThan(0.8);
  expect(fields.start.impact).toBe(1);
  expect(fields.reduced.impact).toBe(0);
  expect(fields.reduced.energy).toBeCloseTo(fields.start.energy / 4);
  expect(fields.finished.impact).toBe(0);
});

test('starts the song and autoplay from the cover', async ({ page }) => {
  await page.goto('/?demo&lang=en');
  const start = page.getByRole('button', {
    name: 'press enter or tap to play',
  });
  const sound = page.getByRole('button', { name: 'Sound', exact: true });
  const autoplay = page.getByRole('button', { name: 'Auto-play' });
  await expect(start).toBeVisible();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await start.click();
  await expect(start).toBeHidden();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await expect(autoplay).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/?demo&lang=en&mute');
  await expect(start).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(start).toBeHidden();
  await expect(autoplay).toHaveAttribute('aria-pressed', 'true');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
});

test('keeps the intro audible at energy zero', async ({ page }) => {
  await page.goto('/?demo&mute');
  const audible = await page.evaluate(async (url) => {
    const { scheduleBeat, songSeed } = await import(url);
    const context = new OfflineAudioContext(1, 48000, 48000);
    scheduleBeat(
      context.destination,
      { id: 'cover', energy: 0 },
      songSeed(2026),
      0,
      0,
      1,
    );
    const audio = await context.startRendering();
    return audio.getChannelData(0).some((value) => Math.abs(value) > 0.005);
  }, '/src/audio/music.ts');
  expect(audible).toBe(true);
});
