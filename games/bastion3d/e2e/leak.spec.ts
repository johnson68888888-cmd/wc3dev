// GPU resource lifetime: playing a round and restarting must not grow the renderer's resource counts.
import { expect, type Page, test } from '@playwright/test';
import { distUrl, nextFrames, watchErrors } from '../../../e2e-utils.ts';

const KEYS = ['geometries', 'attributes', 'textures', 'uniformBuffers', 'renderTargets'] as const;
type Mem = Record<(typeof KEYS)[number], number>;
/** One busy round: buildings, soldiers, a zombie crowd fighting at the walls, then a restart. */
async function round(page: Page): Promise<Mem> {
  await page.evaluate(`
    __dbg.startGame(1);
    for (const [key, x, z] of [['tower', 7, 7], ['house', -8, 6], ['wall', 4, -9], ['ballista', -6, -8]])
      __dbg.command({ t: 'build', key, x, z });
    for (let i = 0; i < 6; i++) __dbg.uSpawn(i % 2 ? 'ranger' : 'sniper', i - 3, 2);
    for (let i = 0; i < 60; i++) __dbg.zSpawn(i % 3, Math.cos(i) * 18, Math.sin(i) * 18, true);
    __dbg.setSpeed(3);
  `);
  await nextFrames(page, 6);
  await page.evaluate('__dbg.startGame(1); __dbg.setSpeed(0)');
  await nextFrames(page, 3);
  const m = (await page.evaluate('({ ...__dbg.renderer.info.memory })')) as Mem;
  return Object.fromEntries(KEYS.map((k) => [k, m[k]])) as Mem;
}

// resource counts do not depend on the canvas size; small pixels keep software rendering fast
test.use({ viewport: { width: 640, height: 400 } });

test('restarting leaks no geometries, buffers or textures', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await watchErrors(page);
  await page.goto(distUrl('bastion3d', '#webgl'));
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
  // detail changes mid-test (slow CI frames) add or drop shadow / LOD render state: hold the cheapest step
  await page.evaluate('__dbg.scale.pin(__dbg.scale.quality.count - 1)');
  // the first round also fills shared caches (building models, fx pools): compare later rounds with it
  const first = await round(page);
  const second = await round(page);
  // uniform buffers: per-object render state, freed by release() when views drop meshes; a leak is growth
  for (const k of KEYS) expect(second[k], k).toBeLessThanOrEqual(first[k]);
  expect(errors).toEqual([]);
});
