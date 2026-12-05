// Playwright smoke tests for bastion3d (run against dist/bastion3d.html).
import { expect, test } from '@playwright/test';
import { distUrl, expectInBudget, openGame, PHONE_BUDGET, watchErrors } from '../../../e2e-utils.ts';

type TestResult = { pass: number; fail: number; results: { name: string; ok: boolean; info: string }[] };

test.describe('budget', () => {
  // counts depend on the aspect ratio, not the size (1280 × 800 vs 640 × 400: ±1 call); fewer pixels to software-render
  test.use({ viewport: { width: 640, height: 400 } });
  test('loads and starts a game within the draw budget', async ({ page }) => {
    const errors = await watchErrors(page);
    // cloud browsers have no WebGPU adapter: run the WebGPU renderer on its WebGL 2 backend
    await openGame(page, 'bastion3d', '#webgl#perf');
    await page.click('#b-start');
    await expect(page.locator('#menu')).toBeHidden();
    await expectInBudget(page);
    // the cheapest quality step (lowest detail, smallest render scale) must fit a mid-range phone
    await page.evaluate('__dbg.scale.pin(__dbg.scale.quality.count - 1)');
    await expectInBudget(page, PHONE_BUDGET);
    expect(errors).toEqual([]);
  });

  test('a built-up base under siege fits the phone budget at the cheapest step', async ({ page }) => {
    const errors = await watchErrors(page);
    await openGame(page, 'bastion3d', '#webgl#perf');
    // 60 buildings in rings around the keep, 30 soldiers, 300 zombies closing in (about 124 calls / 2.4 M)
    const built = await page.evaluate(() => {
      const D = (window as unknown as { __dbg: SiegeDbg }).__dbg;
      D.scale.pin(D.scale.quality.count - 1);
      D.startGame(1);
      const keys = ['tower', 'house', 'ballista', 'tower', 'house', 'wall', 'wall', 'wall'];
      for (let i = 0; i < 60; i++) {
        const [a, r] = [i * 2.4, 8 + (i % 6) * 3];
        D.placeBuilding(
          keys[i % keys.length] as string,
          Math.round(Math.cos(a) * r),
          Math.round(Math.sin(a) * r),
          true,
        );
      }
      for (let i = 0; i < 30; i++) D.uSpawn(i % 2 ? 'ranger' : 'sniper', (i % 6) - 3, 2 + Math.floor(i / 6));
      for (let i = 0; i < 300; i++) D.zSpawn(i % 3, Math.cos(i) * 30, Math.sin(i) * 30, true);
      return D.BLD.length;
    });
    expect(built).toBeGreaterThan(50);
    await expectInBudget(page, PHONE_BUDGET);
    expect(errors).toEqual([]);
  });
});

/** Debug handles the siege scenario uses (`window.__dbg`, main.ts). */
interface SiegeDbg {
  scale: { pin(i: number): void; quality: { count: number } };
  startGame(difficulty: number): void;
  placeBuilding(key: string, x: number, z: number, instant: boolean): void;
  uSpawn(key: string, x: number, z: number): void;
  zSpawn(type: number, x: number, z: number, active: boolean): void;
  BLD: unknown[];
}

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
