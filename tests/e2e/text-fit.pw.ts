import { expect, test } from '@playwright/test';

interface TextReport {
  seen: Set<string>;
  violations: Set<string>;
}

type AuditWindow = Window & { storyText: TextReport };

for (const lang of ['en', 'id'] as const) {
  test(`fits every slide at a narrow viewport in ${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 710 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      const diagnostics: TextReport = {
        seen: new Set(),
        violations: new Set(),
      };
      (window as unknown as AuditWindow).storyText = diagnostics;
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (
        text,
        x,
        y,
        maxWidth,
      ) {
        const stage = this.canvas.closest<HTMLElement>('[data-slide]');
        const slide = stage?.dataset.slide;
        if (slide && text.trim() && this.globalAlpha > 0.08) {
          diagnostics.seen.add(slide);
          const size = this.measureText(text);
          const scale =
            maxWidth && size.width ? Math.min(1, maxWidth / size.width) : 1;
          const transform = this.getTransform();
          const canvas = this.canvas.getBoundingClientRect();
          const left =
            canvas.left +
            ((x - size.actualBoundingBoxLeft * scale) *
              transform.a *
              canvas.width) /
              this.canvas.width;
          const right =
            canvas.left +
            ((x + size.actualBoundingBoxRight * scale) *
              transform.a *
              canvas.width) /
              this.canvas.width;
          const top =
            canvas.top +
            ((y - size.actualBoundingBoxAscent) * transform.d * canvas.height) /
              this.canvas.height;
          const bottom =
            canvas.top +
            ((y + size.actualBoundingBoxDescent) *
              transform.d *
              canvas.height) /
              this.canvas.height;
          if (
            left < canvas.left - 1 ||
            right > canvas.right + 1 ||
            top < canvas.top - 1 ||
            bottom > canvas.bottom + 1
          )
            diagnostics.violations.add(
              `${slide}: ${text} extends outside the canvas`,
            );
          const toolbar = stage.querySelectorAll(
            '[data-viewer-controls] > button, [data-viewer-controls] > select, [data-viewer-controls] > [role="radiogroup"]',
          );
          for (const control of toolbar) {
            const bounds = control.getBoundingClientRect();
            if (
              left < bounds.right - 1 &&
              right > bounds.left + 1 &&
              top < bounds.bottom - 1 &&
              bottom > bounds.top + 1
            )
              diagnostics.violations.add(
                `${slide}: ${text} touches a viewer control`,
              );
          }
        }
        fillText.call(this, text, x, y, maxWidth);
      };
    });
    await page.goto(`/?demo=multi&lang=${lang}&mute`);
    const stage = page.locator('[data-slide]');
    await expect(stage).toHaveAttribute('data-slide', 'cover');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const ids = await page.evaluate(async (url) => {
      const { slideRegistry } = await import(url);
      return slideRegistry.map(({ id }: { id: string }) => id) as string[];
    }, '/src/slides/registry.ts');
    for (const [index, id] of ids.entries()) {
      await expect(stage).toHaveAttribute('data-slide', id);
      await expect
        .poll(() =>
          page.evaluate(
            (id) => (window as unknown as AuditWindow).storyText.seen.has(id),
            id,
          ),
        )
        .toBe(true);
      if (index + 1 < ids.length) await stage.press('ArrowRight');
    }
    const violations = await page.evaluate(() => [
      ...(window as unknown as AuditWindow).storyText.violations,
    ]);
    expect(violations).toEqual([]);
  });
}
