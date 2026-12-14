// Water as a firebreak (fire-spread.ts): trees beside water light less often, burning ground beside water dies sooner.
import { beforeEach, expect, test } from 'vitest';
import { FIRE } from '../data/fire.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { CELL, gBlock, gFire, N, trees } from '../world/grid.ts';
import { GROUND_TICKS } from './fire-spread.ts';

const X0 = 20;
const Z0 = 20;
const LEN = 40;
const at = (x: number, z: number): number => z * N + x;

/** Burning ground column at X0, a tree column at X0+1, and column X0+2 of `side` cells (water or free). */
function strip(side: number): number {
  freshGame(true);
  G.rules = { ...G.rules, fireSpread: 'normal' };
  EV.clear();
  trees.length = 0;
  for (let z = Z0; z < Z0 + LEN; z++) {
    for (let x = X0 - 1; x <= X0 + 3; x++) gBlock[at(x, z)] = CELL.free;
    gBlock[at(X0 + 1, z)] = CELL.tree;
    gBlock[at(X0 + 2, z)] = side;
    gFire[at(X0, z)] = 255;
  }
  let lit = 0;
  runSim(2, undefined, () => {
    for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.treeIgnited) lit++;
  });
  return lit;
}

beforeEach(() => EV.clear());

test('trees beside water ignite less often than the same trees beside dry ground', () => {
  const dry = strip(CELL.free);
  const wet = strip(CELL.water);
  expect(dry).toBeGreaterThan(10);
  expect(wet).toBeLessThan(dry * Math.max(FIRE.waterMin, FIRE.waterDamp ** 3) * 2);
  expect(wet).toBeLessThan(dry);
});

test('burning ground beside water burns out after half the ticks', () => {
  freshGame(true);
  trees.length = 0;
  const wetC = at(40, 40);
  const dryC = at(60, 60);
  for (const c of [wetC, dryC]) {
    gBlock[c] = CELL.free;
    gFire[c] = GROUND_TICKS;
  }
  gBlock[wetC + 1] = CELL.water;
  const ticksLeft = (c: number): number => gFire[c];
  runSim(FIRE.tick * 2 + 0.01);
  expect(ticksLeft(wetC)).toBe(Math.max(0, GROUND_TICKS - 4));
  expect(ticksLeft(dryC)).toBe(GROUND_TICKS - 2);
});
