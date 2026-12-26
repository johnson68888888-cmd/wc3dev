// GPU resource lifetime: playing a round and restarting, or switching maps, must not grow the renderer's resources.
import { expect, type Page, test } from '@playwright/test';
import { nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';
import { holdClock, installClock, stepFrames } from '../../../scripts/page-clock.ts';

const KEYS = ['geometries', 'attributes', 'textures', 'uniformBuffers', 'renderTargets'] as const;
type Mem = Record<(typeof KEYS)[number], number>;
/** One busy round: buildings, soldiers, a zombie crowd fighting at the walls, then a restart. */
async function round(page: Page): Promise<Mem> {
  await page.evaluate(`
    window.__reseed();
    __dbg.startGame(1);
    for (const [key, x, z] of [['tower', 7, 7], ['house', -8, 6], ['wall', 4, -9], ['ballista', -6, -8]])
      __dbg.command({ t: 'build', key, x, z });
    for (let i = 0; i < 6; i++) __dbg.uSpawn(i % 2 ? 'ranger' : 'sniper', i - 3, 2);
    for (let i = 0; i < 60; i++) __dbg.zSpawn(i % 3, Math.cos(i) * 18, Math.sin(i) * 18, true);
    __dbg.setSpeed(3);
  `);
  await stepFrames(page, 20);
  await page.evaluate('window.__reseed(); __dbg.startGame(1); __dbg.setSpeed(0)');
  await stepFrames(page, 3);
  const m = (await page.evaluate('({ ...__dbg.renderer.info.memory })')) as Mem;
  return Object.fromEntries(KEYS.map((k) => [k, m[k]])) as Mem;
}

/** Resource counts once a new game on `map` (default: the default map) is running, its world built. */
async function onMap(page: Page, map?: Record<string, string | number>): Promise<Mem> {
  await page.evaluate(async (m) => {
    (window as unknown as { __reseed(): void }).__reseed();
    await (window.__dbg.startGame as (d: number, m: unknown) => Promise<void>)(1, m);
    (window.__dbg.setSpeed as (speed: number) => void)(0);
  }, map);
  await nextFrames(page, 3);
  const m = (await page.evaluate('({ ...__dbg.renderer.info.memory })')) as Mem;
  return Object.fromEntries(KEYS.map((k) => [k, m[k]])) as Mem;
}

// resource counts do not depend on the canvas size; small pixels keep software rendering fast
test.use({ viewport: { width: 640, height: 400 } });

test('restarting leaks no geometries, buffers or textures', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await watchErrors(page);
  await installClock(page);
  await openGame(page, 'bastion3d', '#webgl');
  // detail changes mid-test (slow CI frames) add or drop shadow / LOD render state: hold the cheapest step
  await page.evaluate('__dbg.scale.pin(__dbg.scale.quality.count - 1)');
  // Compare the same stretch of battle. Six real frames can mean less than one attack on a fast GPU.
  await holdClock(page);
  // The first round fills the shared caches (building models, fx pools).
  await round(page);
  const first = await round(page);
  const second = await round(page);
  // uniform buffers: per-object render state, freed by release() when views drop meshes; a leak is growth
  for (const k of KEYS) expect(second[k], k).toBeLessThanOrEqual(first[k]);
  expect(errors).toEqual([]);
});

// each map change bakes a splat map, ≈ 25 s on software GL in CI (more right after load, behind the warm-up draw):
// the page opens on the default map, so going away and back is three bakes; the config's 10 min timeout applies
test('switching maps frees the old forest, grass, terrain and water', async ({ page }) => {
  const errors = await watchErrors(page);
  await installClock(page);
  await openGame(page, 'bastion3d', '#webgl');
  await page.evaluate('__dbg.scale.pin(__dbg.scale.quality.count - 1)');
  const big = {
    seed: 4,
    size: 'large',
    water: 'sea',
    relief: 'highland',
    biome: 'snow',
    weather: 'clear',
    fog: 'on',
  };
  // The two maps cache different models. Exercise both directions before comparing complete round trips.
  await onMap(page, big);
  await onMap(page);
  expect(errors).toEqual([]);
  const first = await onMap(page, big);
  await onMap(page);
  const again = await onMap(page, big);
  for (const k of KEYS) expect(again[k], k).toBeLessThanOrEqual(first[k]);
  expect(errors).toEqual([]);
});
