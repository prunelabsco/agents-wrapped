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
  const filter = page.getByRole('combobox', {
    name: id.agentFilter,
    exact: true,
  });
  await expect(canvas).toHaveAccessibleName(/Claude Code.*Codex.*Gemini CLI/);
  await stage.press('ArrowRight');
  await filter.selectOption('gemini');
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
  const ending = page.getByRole('combobox', { name: id.agentWrapped });
  await ending.selectOption('combined');
  await expect(canvas).toHaveAccessibleName(/Claude Code.*Codex.*Gemini CLI/);
});
