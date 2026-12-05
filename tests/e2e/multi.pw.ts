import { expect, test } from '@playwright/test';
import { en } from '../../web/src/i18n/en.ts';
import { id } from '../../web/src/i18n/id.ts';

test('shows agent comparisons and the observed handoff only in the combined story', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?demo=multi&lang=en');
  const canvas = page.getByRole('img');
  const stage = page.getByRole('group', { name: en.title, exact: true });
  await expect(canvas).toHaveAccessibleName(/Claude Code.*Codex.*Gemini CLI/);
  for (
    let index = 0;
    index < 35 &&
    !(await canvas.getAttribute('aria-label'))?.startsWith(en.lineupTitle);
    index++
  )
    await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    /Agent Lineup.*Claude Code.*Codex.*Gemini CLI/,
  );
  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(/Head to Head.*Claude Code.*Codex/);
  await stage.press('ArrowRight');
  await expect(canvas).toHaveAccessibleName(
    /Busiest Agent Switch.*Claude Code → Codex.*5 switches/,
  );
  await page.getByRole('button', { name: en.switchLanguage }).click();
  await expect(canvas).toHaveAccessibleName(new RegExp(id.comboTitle));
  await page.goto('/?demo&lang=en');
  for (
    let index = 0;
    index < 35 &&
    !(await page.getByRole('button', { name: en.nextSlide }).isDisabled());
    index++
  ) {
    await stage.press('ArrowRight');
    await expect(canvas).not.toHaveAccessibleName(
      /Agent Lineup|Head to Head|Busiest Agent Switch/,
    );
  }
  await expect(canvas).toHaveAccessibleName(/^Summary/);
});

test('filters an agent, resets to its cover and opens the combined story from the end', async ({
  page,
}) => {
  await page.goto('/?demo=multi&lang=id');
  const canvas = page.getByRole('img');
  const stage = page.getByRole('group', { name: id.title, exact: true });
  const filter = page.getByRole('button', { name: new RegExp(id.agentFilter) });
  await expect(canvas).toHaveAccessibleName(/Claude Code.*Codex.*Gemini CLI/);
  await stage.press('ArrowRight');
  await filter.click();
  await page.getByRole('button', { name: id.gemini, exact: true }).click();
  await expect(canvas).toHaveAccessibleName('Agents Wrapped. 2026. Gemini CLI');
  await expect(page.getByRole('main')).toHaveCSS('--palette-glow', '#3d7bff');
  const next = page.getByRole('button', { name: id.nextSlide });
  for (let index = 0; index < 35 && !(await next.isDisabled()); index++) {
    await stage.press('ArrowRight');
    await expect(canvas).not.toHaveAccessibleName(
      /Jajaran Agent|Adu Statistik|Perpindahan Agent/,
    );
  }
  await expect(canvas).toHaveAccessibleName(/^Rekap.*Gemini CLI/);
  await filter.click();
  await page.getByRole('button', { name: id.allAgents, exact: true }).click();
  await expect(canvas).toHaveAccessibleName(/Claude Code.*Codex.*Gemini CLI/);
});

for (const mode of ['single', 'multi'] as const) {
  test(`auto-plays the ${mode}-agent demo from cover through summary without errors`, async ({
    page,
    baseURL,
  }) => {
    const errors: string[] = [];
    const requests: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (new URL(request.url()).origin !== baseURL)
        requests.push(request.url());
    });
    await page.clock.install();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(
      mode === 'single' ? '/?demo&lang=en&mute' : '/?demo=multi&lang=id&mute',
    );
    const messages = mode === 'single' ? en : id;
    const stage = page.getByRole('group', {
      name: messages.title,
      exact: true,
    });
    await expect(stage).toHaveAttribute('data-slide', 'cover');
    const seen = ['cover'];
    const auto = page.getByRole('button', { name: messages.autoPlay });
    await auto.click();
    for (let step = 0; step < 35 && seen.at(-1) !== 'summary'; step++) {
      const previous = seen.at(-1);
      await page.clock.runFor(40);
      await page.clock.fastForward(12_000);
      await expect(stage).not.toHaveAttribute('data-slide', previous ?? '');
      seen.push((await stage.getAttribute('data-slide')) ?? '');
    }
    await expect(stage).toHaveAttribute('data-slide', 'summary');
    await page.clock.runFor(40);
    await page.clock.fastForward(12_000);
    await expect(auto).toHaveAttribute('aria-pressed', 'false');
    expect(new Set(seen).size).toBe(seen.length);
    if (mode === 'single') expect(seen).not.toContain('head-to-head');
    else
      expect(seen).toEqual(
        expect.arrayContaining([
          'lineup',
          'head-to-head',
          'combo',
          'agent-twin',
        ]),
      );
    expect(errors).toEqual([]);
    expect(requests).toEqual([]);
  });
}
