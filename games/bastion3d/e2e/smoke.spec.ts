// Playwright smoke tests for bastion3d (run against dist/bastion3d.html).
import { expect, type Page, test } from '@playwright/test';
import {
  distUrl,
  expectInBudget,
  expectNoWebGPUMessage,
  expectPipelines,
  expectRealGPU,
  expectSampledTextures,
  LOW_BUDGET,
  matchStarted,
  openGame,
  watchErrors,
} from '../../../e2e-utils.ts';
import { UPGRADE } from '../src/data/forge.ts';
import { Q } from '../src/data/quality.ts';
import { ZSTATE } from '../src/zombies/zombies.ts';
import { select } from './ui-scenes.ts';
import { classicMap, ev } from './view.ts';

type TestResult = { pass: number; fail: number; results: { name: string; ok: boolean; info: string }[] };

test.describe('budget', () => {
  // counts depend on the aspect ratio, not the size (1280 × 800 vs 640 × 400: ±1 call); fewer pixels to software-render
  test.use({ viewport: { width: 640, height: 400 } });
  // one page for both scenarios: software WebGL pays the cold shader compile once per page
  test('the opening view, a base under siege by the boss and a 3500-zombie horde fit the budgets', async ({ page }) => {
    const errors = await watchErrors(page);
    // cloud browsers have no WebGPU adapter: run the WebGPU renderer on its WebGL 2 backend
    await classicMap(page);
    await openGame(page, 'bastion3d', '#webgl#perf');
    // Keep the fixture writable until the last spawn. The Worker owns subsequent attacks.
    await page.evaluate("__dbg.battle.configure('main')");
    // a real click waits for the button to hold still over several frames, and software frames take seconds here
    await page.locator('#b-start').dispatchEvent('click');
    await matchStarted(page);
    await expectInBudget(page);
    const noNewPipelines = await expectPipelines(page);
    // the cheapest quality step (lowest detail, smallest render scale) must fit a weak integrated GPU
    await page.evaluate('__dbg.scale.pin(__dbg.scale.quality.count - 1)');
    await expectInBudget(page, LOW_BUDGET);
    expect(await buildSiege(page)).toBeGreaterThan(50);
    await expectGuardFx(page);
    await expectInBudget(page, LOW_BUDGET);
    const horde = await addHorde(page, 3200);
    expect(horde.total).toBeGreaterThan(3400);
    await expectInBudget(page, LOW_BUDGET);
    if (process.env.PERF) {
      await page.waitForFunction("__dbg.battle.info().phase === 'running'", null, { timeout: 20000 });
      await liveAwakening(page, horde.start);
      await select(page, '[d.heroUnit()]');
      await expect(page.locator('#sel .portrait canvas')).toBeVisible();
      await expectInBudget(page, LOW_BUDGET);
    }
    // warmUp compiled everything the siege shows: nothing compiles (stutters) during play
    await noNewPipelines();
    await expectSampledTextures(page);
    expect(errors).toEqual([]);
  });
});

/** Exercise the real contact surface during the full siege, not just the idle armour. */
async function liveAwakening(page: Page, start: number): Promise<void> {
  // Hammer hits now use the shared hero stage. Observe a new wave while its impact is on screen.
  await page.waitForFunction(
    (since) => {
      const d = (window as unknown as { __dbg: SiegeDbg }).__dbg;
      return (
        d.shields.parent.visible &&
        d.G.hero.fronts.some((w) => w.kind === 'iron' && w.born > since && d.G.time - w.born < 0.25)
      );
    },
    start,
    { timeout: 20000 },
  );
}

/** New game: 60 buildings in rings around the keep, 30 soldiers and an iron guard, 300 zombies and the boss closing
 *  in (~120 calls). */
function buildSiege(page: Page): Promise<number> {
  return page.evaluate((rank) => {
    const D = (window as unknown as { __dbg: SiegeDbg }).__dbg;
    D.startGame(1);
    const keys = ['tower', 'house', 'ballista', 'tower', 'house', 'wall', 'wall', 'wall'];
    for (let i = 0; i < 60; i++) {
      const [a, r] = [i * 2.4, 8 + (i % 6) * 3];
      D.placeBuilding(keys[i % keys.length], Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), true);
    }
    for (let i = 0; i < 30; i++) D.uSpawn(i % 2 ? 'ranger' : 'sniper', (i % 6) - 3, 2 + Math.floor(i / 6));
    // the iron guard's model, and the wall of shields round the hero (meshes warmUp compiled while hidden)
    D.heroSpawned(D.uSpawn('iron', 0, 4));
    D.G.hero.st.bulwark = 99;
    D.G.hero.st.unbowed = 99;
    D.G.hero.stFull.unbowed = 100;
    // the remaining skinned GLB heroes and two summoned ghouls beside it (loaded and compiled before warmUp)
    D.uSpawn('hero', -2, 4);
    D.uSpawn('blademaster', -1, 4);
    D.uSpawn('lichking', 2, 4);
    // Stress all four cosmetic loadouts together without adding an extra render pass per hero.
    for (const levels of Object.values(D.G.hero.upgrades)) levels.fill(rank);
    D.uSpawn('ghoul', 3, 4);
    D.uSpawn('ghoul', 3.8, 4.5);
    for (let i = 0; i < 300; i++) D.zSpawn(i % 3, Math.cos(i) * 30, Math.sin(i) * 30, true);
    // the boss shows when bossId names a live zombie; its eye light, in the scene while hidden, recompiles nothing
    D.G.bossId = D.Z.id[D.zSpawn(3, 24, 6, true)] ?? -1;
    return D.BLD.length;
  }, UPGRADE.max);
}

/** The siege's iron guard is the live hero and the shields of its wall stand round it; all
 *  skinned GLB units (ranger, iron guard, blademaster, frost knight, and pooled ghouls) are drawn. */
async function expectGuardFx(page: Page): Promise<void> {
  const D = 'window.__dbg';
  expect(await page.evaluate(`${D}.heroUnit()?.def.key`)).toBe('iron');
  await page.waitForFunction(`${D}.shields.count > 0 && ${D}.shields.parent.visible`, null, { timeout: 120_000 });
  await page.waitForFunction(
    `${D}.glbHeroState('hero')?.shown && ${D}.glbHeroState('iron')?.shown` +
      ` && ${D}.glbHeroState('blademaster')?.shown && ${D}.glbHeroState('lichking')?.shown` +
      ` && ${D}.glbHeroState('ghoul')?.count >= 2`,
    null,
    { timeout: 120_000 },
  );
}

/** n more zombies in a 30–80 m ring around the camp, all in front of the camera at some distance (all four LODs). */
function addHorde(page: Page, count: number): Promise<{ total: number; start: number }> {
  return page.evaluate(
    ({ n, quality }) => {
      const D = (window as unknown as { __dbg: SiegeDbg }).__dbg;
      for (let i = 0; i < n; i++) {
        const r = 30 + ((i * 0.618) % 1) * 50;
        D.zSpawn(i % 7 ? 0 : 1 + (i % 2), Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r, true);
      }
      if (quality !== null) {
        D.G.hero.items[0] = { base: 'hammer', q: quality, lv: 8, aff: [] };
        const s = D.heroUnit();
        if (!s) throw new Error('missing guard');
        for (const dx of [-1, 0, 1]) {
          const j = D.zSpawn(0, s.x + dx, s.z + 1.35, true);
          D.Z.stun[j] = D.Z.stunFull[j] = 30;
          D.Z.hp[j] = D.Z.mhp[j] = 50000;
        }
      }
      D.battle.configure('auto');
      return { total: D.Z.n, start: D.G.time };
    },
    { n: count, quality: process.env.PERF ? Q.purple : null },
  );
}

/** Debug handles the siege scenario uses (`window.__dbg`, main.ts). */
interface SiegeDbg {
  battle: { configure(mode: 'auto'): void };
  startGame(difficulty: number): void;
  placeBuilding(key: string, x: number, z: number, instant: boolean): void;
  uSpawn(key: string, x: number, z: number): unknown;
  heroSpawned(s: unknown): void;
  heroUnit(): { x: number; z: number; def: { key: string } } | undefined;
  shields: { count: number; parent: { visible: boolean } };
  glbHeroState(key: string): { shown: boolean; count: number } | null;
  zSpawn(type: number, x: number, z: number, active: boolean): number;
  BLD: unknown[];
  G: {
    time: number;
    bossId: number;
    hero: {
      fronts: { kind: string; born: number }[];
      items: unknown[];
      upgrades: Record<string, number[]>;
      st: { bulwark: number; unbowed: number };
      stFull: { unbowed: number };
    };
  };
  Z: { n: number; id: Int32Array; stun: Float32Array; stunFull: Float32Array; hp: Float32Array; mhp: Float32Array };
}

test('asks for a newer browser when WebGPU is missing', ({ page }) => expectNoWebGPUMessage(page, 'bastion3d'));

/** Opens the page with an in-browser test hash and returns the report it publishes as `window.__TEST`. */
async function inPageTests(page: Page, hash: string, afterGoto?: () => Promise<void>): Promise<TestResult> {
  await page.goto(await distUrl('bastion3d', hash));
  await afterGoto?.();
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
  const r = await inPageTests(page, '#test', async () => console.log(`perf adapter: ${await expectRealGPU(page)}`));
  expect(r.results.filter((t) => !t.ok)).toEqual([]);
});

test('only the active living selection renders a portrait @perf', async ({ page }) => {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', '#perf');
  await expectRealGPU(page);
  await page.click('#b-start');
  await matchStarted(page);
  await ev(page, '__dbg.setSpeed(0)');
  await expectInBudget(page); // Wait for the first rendered battlefield frame before switching selection.
  const noNewPipelines = await expectPipelines(page);
  const face = page.locator('#sel .portrait canvas');
  await select(page, "[d.uSpawn('hero', 1, 5)]");
  await expect(face).toBeVisible();
  await expect(page.locator('#sel .portrait .lvb')).toBeVisible();
  await select(page, "[d.uSpawn('ranger', 2, 5), d.uSpawn('sniper', 3, 5)]");
  await expect(face).toHaveCount(1);
  await expectInBudget(page);
  await select(page, '[]');
  await expect(face).toHaveCount(0);
  await ev(page, `{const d = __dbg, i = d.zSpawn(0, 0, 8, true); d.sel.z = {row:i, id:d.Z.id[i]};}`);
  await expect(face).toBeVisible();
  await ev(page, `__dbg.Z.state[__dbg.sel.z.row] = ${ZSTATE.dying}`);
  await expect(face).toHaveCount(0);
  await select(page, "[d.uSpawn('guardsman', 4, 5)]");
  await expect(face).toBeVisible();
  await select(page, 'd.BLD.filter(b => b.alive).slice(0,1)', true);
  await expect(page.locator('#sel .portrait')).toBeVisible();
  await expect(face).toHaveCount(0);
  await noNewPipelines();
  expect(errors).toEqual([]);
});
