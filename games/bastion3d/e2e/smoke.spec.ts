// Playwright smoke tests for bastion3d (run against dist/bastion3d.html).
import { expect, test } from '@playwright/test';
import { distUrl, expectInBudget, PHONE_BUDGET, watchErrors } from '../../../e2e-utils.ts';

type TestResult = { pass: number; fail: number; results: { name: string; ok: boolean; info: string }[] };

test.describe('budget', () => {
  // counts depend on the aspect ratio, not the size (1280 × 800 vs 640 × 400: ±1 call); fewer pixels to software-render
  test.use({ viewport: { width: 640, height: 400 } });
  test('loads and starts a game within the draw budget', async ({ page }) => {
    const errors = await watchErrors(page);
    // cloud browsers have no WebGPU adapter: run the WebGPU renderer on its WebGL 2 backend
    await page.goto(distUrl('bastion3d', '#webgl#perf'));
    await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
    await page.click('#b-start');
    await expect(page.locator('#menu')).toBeHidden();
    await expectInBudget(page);
    // the cheapest quality step (lowest detail, smallest render scale) must fit a mid-range phone
    await page.evaluate('__dbg.scale.pin(__dbg.scale.quality.count - 1)');
    await expectInBudget(page, PHONE_BUDGET);
    expect(errors).toEqual([]);
  });
});

test('asks for a newer browser when WebGPU is missing', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', { value: undefined }));
  await page.goto(distUrl('bastion3d'));
  await expect(page.locator('#loading')).toContainText('需要最新版浏览器');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as { __noWebGPU?: boolean }).__noWebGPU)).toBe(true);
  expect(errors).toEqual([]);
});

test('in-browser view checks pass (#test-quick)', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('bastion3d', '#test-quick'));
  const r = (await (
    await page.waitForFunction(() => (window as { __TEST?: TestResult }).__TEST, null, {
      timeout: 540_000,
      polling: 1000,
    })
  ).jsonValue()) as TestResult;
  expect(r.results.filter((t) => !t.ok)).toEqual([]);
  expect(r.pass).toBeGreaterThanOrEqual(9);
  expect(errors).toEqual([]);
});

test('performance checks pass (#test) @perf', async ({ page }) => {
  await page.goto(distUrl('bastion3d', '#test'));
  const r = (await (
    await page.waitForFunction(() => (window as { __TEST?: TestResult }).__TEST, null, {
      timeout: 540_000,
      polling: 1000,
    })
  ).jsonValue()) as TestResult;
  expect(r.results.filter((t) => !t.ok)).toEqual([]);
});
