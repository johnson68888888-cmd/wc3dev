// Corpse piles: a walker over fresh corpses is slower than over none, the slowdown is capped, burning zombies are
// exempt, and a corpse on a burning cell is cremated on the next step.
import { beforeEach, expect, test } from 'vitest';
import { pileBegin, pileSpeed } from './corpse-pile.ts';
import { PILE } from './data/corpse-pile.ts';
import { ZOMBIE, ZTYPE } from './data/zombies.ts';
import { computeFlow } from './flow.ts';
import { newGame } from './game.ts';
import { CELL, cellIdx, gBlock, gFire } from './grid.ts';
import { SMK, smokeReset } from './smoke.ts';
import { freshGame, runSim } from './test-fixtures.ts';
import { Z, ZSTATE, zIndex, zSpawn } from './zombies.ts';

const WALK_SEC = 1.5;

/** A fresh corpse at (x, z). */
function corpse(x: number, z: number): number {
  const i = zSpawn(ZTYPE.walker, x, z);
  Z.state[i] = ZSTATE.dying;
  Z.mt[i] = 0;
  return i;
}

/** Distance a lone walker covers in WALK_SEC walking -x from (20, 0), `n` corpses on each 2 m cell it passes. */
function run(n: number): number {
  freshGame(true);
  computeFlow();
  for (let x = 19; x > 2; x -= 2) for (let k = 0; k < n; k++) corpse(x, 0.5);
  const i = zSpawn(ZTYPE.walker, 20, 0, true);
  zIndex();
  const [sx, sz] = [Z.x[i], Z.z[i]];
  runSim(WALK_SEC);
  return Math.hypot(Z.x[i] - sx, Z.z[i] - sz);
}

beforeEach(() => newGame(1, 5));

test('a walker over 3 corpses covers less ground than over none', () => {
  const bare = run(0);
  const piled = run(3);
  expect(piled).toBeLessThan(bare * (1 - (PILE.slow * 3) / PILE.cap) * 1.1);
  expect(piled).toBeGreaterThan(0);
});

test('the speed factor grows with the pile up to the cap and a burning zombie ignores it', () => {
  freshGame(true);
  const w = zSpawn(ZTYPE.walker, 0.5, 0.5, true);
  const f: number[] = [];
  for (let n = 0; n <= PILE.cap + 2; n++) {
    if (n > 0) corpse(0.2, 0.2);
    zIndex();
    pileBegin(0);
    f.push(pileSpeed(w));
  }
  expect(f[0]).toBe(1);
  expect(f[PILE.cap]).toBeCloseTo(1 - PILE.slow, 6);
  expect(f[PILE.cap + 2]).toBe(f[PILE.cap]);
  for (let n = 1; n <= PILE.cap; n++) expect(f[n]).toBeLessThan(f[n - 1]);
  Z.burn[w] = 5;
  expect(pileSpeed(w)).toBe(1);
});

test('a corpse on a burning cell is removed next step, one on a cold cell stays until corpseT', () => {
  freshGame(true);
  const c = cellIdx(0.5, 0.5);
  gBlock[c] = CELL.free;
  gFire[c] = 200;
  const hot = corpse(0.5, 0.5);
  const cold = corpse(8.5, 8.5);
  const [hotId, coldId] = [Z.id[hot], Z.id[cold]];
  zIndex();
  runSim(0.1);
  const ids = Array.from(Z.id.subarray(0, Z.n));
  expect(ids).not.toContain(hotId);
  expect(ids).toContain(coldId);
  expect(ZOMBIE.corpseT).toBeGreaterThan(0.1);
});

test('a cremated corpse leaves a cloud and fuels the cell, an aged-out one makes no smoke', () => {
  freshGame(true);
  smokeReset();
  const c = cellIdx(0.5, 0.5);
  gBlock[c] = CELL.free;
  gFire[c] = 10;
  corpse(0.5, 0.5);
  zIndex();
  pileBegin(0.05);
  expect(gFire[c]).toBe(10 + PILE.fuel);
  expect(SMK.n).toBe(1);
  expect(Math.hypot(SMK.x[0] - 0.5, SMK.z[0] - 0.5)).toBeLessThan(1);
  gFire[c] = 250;
  corpse(0.5, 0.5);
  zIndex();
  pileBegin(0.05);
  expect(gFire[c]).toBe(255);

  smokeReset();
  const d = cellIdx(8.5, 8.5);
  gBlock[d] = CELL.free;
  gFire[d] = 0;
  const old = corpse(8.5, 8.5);
  Z.mt[old] = ZOMBIE.corpseT + 1;
  zIndex();
  const n = Z.n;
  pileBegin(0.05);
  expect(Z.n).toBe(n - 1);
  expect(SMK.n).toBe(0);
  expect(gFire[d]).toBe(0);
});
