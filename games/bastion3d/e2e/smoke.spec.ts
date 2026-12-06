// Playwright smoke tests for bastion3d (run against dist/bastion3d.html).
import { expect, type Page, test } from '@playwright/test';
import {
  distUrl,
  expectInBudget,
  expectNoWebGPUMessage,
  expectPipelines,
  nextFrames,
  openGame,
  PHONE_BUDGET,
  watchErrors,
} from '../../../e2e-utils.ts';

type TestResult = { pass: number; fail: number; results: { name: string; ok: boolean; info: string }[] };

test.describe('budget', () => {
  // counts depend on the aspect ratio, not the size (1280 × 800 vs 640 × 400: ±1 call); fewer pixels to software-render
  test.use({ viewport: { width: 640, height: 400 } });
  // one page for both scenarios: software WebGL pays the cold shader compile once per page
  test('the opening view, a built-up base under siege and a 3500-zombie horde fit the budgets', async ({ page }) => {
    const errors = await watchErrors(page);
    // cloud browsers have no WebGPU adapter: run the WebGPU renderer on its WebGL 2 backend
    await openGame(page, 'bastion3d', '#webgl#perf');
    // a real click waits for the button to hold still over several frames, and software frames take seconds here
    await page.locator('#b-start').dispatchEvent('click');
    await expect(page.locator('#menu')).toBeHidden();
    await expectInBudget(page);
    const noNewPipelines = await expectPipelines(page);
    // the cheapest quality step (lowest detail, smallest render scale) must fit a mid-range phone
    await page.evaluate('__dbg.scale.pin(__dbg.scale.quality.count - 1)');
    await expectInBudget(page, PHONE_BUDGET);
    expect(await buildSiege(page)).toBeGreaterThan(50);
    await expectInBudget(page, PHONE_BUDGET);
    expect(await addHorde(page, 3200)).toBeGreaterThan(3400);
    await expectInBudget(page, PHONE_BUDGET);
    // its eye light stays in the scene while hidden: the light set, part of every lit pipeline, does not change
    await addBoss(page);
    // warmUp compiled everything the siege shows: nothing compiles (stutters) during play
    await noNewPipelines();
    expect(errors).toEqual([]);
  });
});

/** New game with 60 buildings in rings around the keep, 30 soldiers, 300 zombies closing in (about 100 calls / 2.4 M). */
function buildSiege(page: Page): Promise<number> {
  return page.evaluate(() => {
    const D = (window as unknown as { __dbg: SiegeDbg }).__dbg;
    D.startGame(1);
    const keys = ['tower', 'house', 'ballista', 'tower', 'house', 'wall', 'wall', 'wall'];
    for (let i = 0; i < 60; i++) {
      const [a, r] = [i * 2.4, 8 + (i % 6) * 3];
      D.placeBuilding(keys[i % keys.length], Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), true);
    }
    for (let i = 0; i < 30; i++) D.uSpawn(i % 2 ? 'ranger' : 'sniper', (i % 6) - 3, 2 + Math.floor(i / 6));
    for (let i = 0; i < 300; i++) D.zSpawn(i % 3, Math.cos(i) * 30, Math.sin(i) * 30, true);
    return D.BLD.length;
  });
}

/** n more zombies in a 30–80 m ring around the camp, all in front of the camera at some distance (all three LODs). */
function addHorde(page: Page, n: number): Promise<number> {
  return page.evaluate((n) => {
    const D = (window as unknown as { __dbg: SiegeDbg }).__dbg;
    for (let i = 0; i < n; i++) {
      const r = 30 + ((i * 0.618) % 1) * 50;
      D.zSpawn(i % 7 ? 0 : 1 + (i % 2), Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r, true);
    }
    return D.Z.n;
  }, n);
}

/** Shows the boss (its model appears when bossId names a live zombie) and draws two frames with it. */
async function addBoss(page: Page): Promise<void> {
  await page.evaluate(() => {
    const D = (window as unknown as { __dbg: SiegeDbg }).__dbg;
    D.G.bossId = D.Z.id[D.zSpawn(3, 24, 6, true)] ?? -1;
  });
  await nextFrames(page, 2);
}

/** Debug handles the siege scenario uses (`window.__dbg`, main.ts). */
interface SiegeDbg {
  startGame(difficulty: number): void;
  placeBuilding(key: string, x: number, z: number, instant: boolean): void;
  uSpawn(key: string, x: number, z: number): void;
  zSpawn(type: number, x: number, z: number, active: boolean): number;
  BLD: unknown[];
  G: { bossId: number };
  Z: { n: number; id: Int32Array };
}

test('asks for a newer browser when WebGPU is missing', ({ page }) => expectNoWebGPUMessage(page, 'bastion3d'));

/** Opens the page with an in-browser test hash and returns the report it publishes as `window.__TEST`. */
async function inPageTests(page: Page, hash: string): Promise<TestResult> {
  await page.goto(distUrl('bastion3d', hash));
  const r = await page.waitForFunction(() => (window as { __TEST?: TestResult }).__TEST, null, {
    timeout: 540_000,
    polling: 1000,
  });
  return (await r.jsonValue()) as TestResult;
}

test('in-browser view checks pass (#test-quick)', async ({ page }) => {
  const errors = await watchErrors(page);
  const r = await inPageTests(page, '#test-quick');
  expect(r.results.filter((t) => !t.ok)).toEqual([]);
  expect(r.pass).toBeGreaterThanOrEqual(9);
  expect(errors).toEqual([]);
});

test('performance checks pass (#test) @perf', async ({ page }) => {
  const r = await inPageTests(page, '#test');
  expect(r.results.filter((t) => !t.ok)).toEqual([]);
});
