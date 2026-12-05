// Playwright smoke tests for the template (run against dist/_template.html).
import { expect, test } from '@playwright/test';
import { distUrl, expectInBudget, watchErrors } from '../../../e2e-utils.ts';

type Handle = { __game?: { sim: { world: { phase: string; x: number; z: number; score: number } } } };

test('template: without WebGPU it asks for a current browser', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('_template'));
  const hasGpu = await page.evaluate(async () => {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return !!(await gpu?.requestAdapter());
  });
  test.skip(hasGpu, 'this browser has WebGPU');
  await expect(page.locator('#loading')).toContainText('需要最新版浏览器');
  expect(await page.evaluate(() => (window as { __noWebGPU?: boolean }).__noWebGPU)).toBe(true);
  expect(errors).toEqual([]);
});

test('template: start, tap the ground, the player walks there', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('_template', '#webgl#perf'));
  await page.click('#start');
  await page.waitForFunction(() => (window as Handle).__game?.sim.world.phase === 'play');
  await page.mouse.click(900, 600);
  await page.waitForFunction(() => {
    const w = (window as Handle).__game?.sim.world;
    return !!w && Math.hypot(w.x, w.z) > 2;
  });
  await expect(page.locator('#start')).toBeHidden();
  await expectInBudget(page);
  expect(errors).toEqual([]);
});
