// Playwright smoke test for the boss viewer (dist/boss.html).
import { expect, test } from '@playwright/test';
import { distUrl, watchErrors } from '../../../e2e-utils.ts';

test('boss viewer loads', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('boss'));
  await page.waitForFunction(() => (window as { __bossReady?: boolean }).__bossReady, null, { timeout: 120_000 });
  expect(errors).toEqual([]);
});
