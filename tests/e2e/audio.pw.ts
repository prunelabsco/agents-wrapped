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
