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

test('replaying the command log from the seed reproduces the game', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('bastion3d'));
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
  const r = await page.evaluate(`(() => {
    const d = __dbg;
    d.renderer.render = () => {};
    d.newGame(1, 11);
    d.G.speed = 0;
    const why = [];
    for (let i = 0; i < 2400; i++) {
      if (i === 0) why.push(d.command({ t: 'build', key: 'tower', x: 7, z: 7 }));
      if (i === 60) why.push(d.command({ t: 'build', key: 'house', x: -8, z: 6 }));
      if (i === 300) why.push(d.command({ t: 'order', ids: d.SOL.filter((s) => s.alive).map((s) => s.id), x: 10, z: 10 }));
      if (i === 400) why.push(d.command({ t: 'callWave' }));
      if (i === 900) why.push(d.command({ t: 'demolish', id: d.BLD.findLast((b) => b.alive && b.def.key === 'house').id }));
      d.simStep(1 / 60);
    }
    const log = structuredClone(d.CMD.log);
    const live = d.stateHash();
    d.replayGame(1, 11, log, 2400);
    return { why, n: log.length, live, replay: d.stateHash(), z: d.Z.n };
  })()`);
  const { why, n, live, replay, z } = r as { why: string[]; n: number; live: string; replay: string; z: number };
  expect(why).toEqual(['', '', '', '', '']);
  expect(n).toBe(5);
  expect(z).toBeGreaterThan(0);
  expect(replay).toBe(live);
  expect(errors).toEqual([]);
});
