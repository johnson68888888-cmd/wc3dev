// Playwright smoke tests for the boss viewer (dist/boss.html).
import { expect, test } from '@playwright/test';
import { distUrl, expectInBudget, PHONE_BUDGET, watchErrors } from '../../../e2e-utils.ts';

// draw counts depend on the aspect ratio, not the size; fewer pixels to software-render
test.use({ viewport: { width: 640, height: 400 } });

test('boss viewer loads and the act buttons drive the boss', async ({ page }) => {
  const errors = await watchErrors(page);
  // cloud browsers have no WebGPU adapter: run the WebGPU renderer on its WebGL 2 backend
  await page.goto(distUrl('boss', '#webgl#perf'));
  await page.waitForFunction(() => (window as { __bossReady?: boolean }).__bossReady, null, { timeout: 120_000 });
  await expect(page.locator('#b-walk')).toHaveAttribute('aria-current', 'true');
  await page.click('#b-roar');
  await expect(page.locator('#b-roar')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#b-auto')).toHaveAttribute('aria-pressed', 'false');
  await page.click('#b-snd');
  await expect(page.locator('#b-snd')).toHaveText('声音：开');
  await expect(page.locator('#stats')).toContainText('FPS');
  // fits the phone budget at full detail (rigid-skinned boss: 61 calls, 1.1 M triangles)
  await expectInBudget(page, PHONE_BUDGET);
  expect(errors).toEqual([]);
});

test('boss viewer asks for a newer browser when WebGPU is missing', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
  await page.goto(distUrl('boss'));
  await expect(page.locator('#loading')).toContainText('需要最新版浏览器');
  expect(await page.evaluate(() => (window as { __noWebGPU?: boolean }).__noWebGPU)).toBe(true);
  expect(errors).toEqual([]);
});
