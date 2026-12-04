// Determinism: same seed + same commands => same state hash (basis for replays and save/load).
import { expect, test } from '@playwright/test';
import { distUrl, watchErrors } from '../../../e2e-utils.ts';

test('same seed and inputs give the same state hash', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('bastion3d'));
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
  const hashes = await page.evaluate(`(() => {
    const d = __dbg;
    d.renderer.render = () => {};
    const run = (seed) => {
      d.newGame(1, seed);
      d.G.speed = 0;
      d.G.gold = d.G.wood = 5000;
      d.G.nextWave = 20;
      d.placeBuilding('tower', 7, 7, true);
      d.placeBuilding('house', -8, 6);
      for (let k = 0; k < 25; k++) d.zSpawn(k % 3, 14 + (k % 5), 12 + ((k / 5) | 0), true);
      for (let i = 0; i < 1800; i++) {
        if (i === 300) d.command({ t: 'order', ids: d.SOL.filter((s) => s.alive).map((s) => s.id), x: 10, z: 10 });
        d.simStep(1 / 60);
      }
      return d.stateHash() + ' k' + d.G.kills + ' z' + d.Z.n;
    };
    return [run(7), run(7), run(8)];
  })()`);
  const [a, b, c] = hashes as string[];
  expect(a).toBe(b);
  expect(c).not.toBe(a);
  expect(a).toMatch(/ k[1-9]/);
  expect(errors).toEqual([]);
});
