import { expect, test } from '@playwright/test';
import { en } from '../../web/src/i18n/en.ts';
import { id } from '../../web/src/i18n/id.ts';

test.use({ locale: 'id-ID' });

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
  const canvas = page.getByRole('img');
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('width', '1080');
  await expect(canvas).toHaveAttribute('height', '1920');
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
