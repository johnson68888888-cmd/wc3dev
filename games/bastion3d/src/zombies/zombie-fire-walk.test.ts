// A zombie that walks onto burning free ground catches fire (BURN.walk per tick); cold, tree / building and flooded
// cells do not light it.
import { beforeEach, expect, test } from 'vitest';
import { BURN } from '../data/status.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { CELL, cellIdx, gBlock, gFire, gHeight, NN } from '../world/grid.ts';
import { cornerHeights } from '../world/heights.ts';
import { zStatusLeft } from './status.ts';
import { zUpdate } from './zombie-step.ts';
import { Z, ZSTATE, zIndex, zSpawn } from './zombies.ts';

const DT = 0.05;
const TICKS = 40;
const alone = (x: number, z: number): number => {
  const i = zSpawn(ZTYPE.walker, x, z);
  Z.hp[i] = Z.mhp[i] = 1e6;
  Z.state[i] = ZSTATE.active;
  zIndex();
  return i;
};
/** Burning flag of a zombie after `n` BURN.ticks of steps (freshly spawned zombies stay put: no target). */
const lit = (x: number, z: number, cold = false): boolean => {
  const c = cellIdx(x, z);
  gBlock[c] = CELL.free;
  gFire[c] = cold ? 0 : 200;
  const i = alone(x, z);
  for (let n = 0; n < Math.round((BURN.tick * TICKS) / DT); n++) {
    G.time += DT;
    zUpdate(DT);
    if (Z.burn[i] > 0) return true;
  }
  return false;
};

beforeEach(() => {
  newGame(1, 5);
  freshGame(true);
});

test('a zombie on a burning ground cell ignites', () => {
  expect(lit(0, 0)).toBe(true);
});

test('a zombie on a cold cell does not ignite', () => {
  expect(lit(0, 0, true)).toBe(false);
});

test('a zombie on a burning tree or building cell does not ignite from the ground', () => {
  for (const kind of [CELL.tree, CELL.building]) {
    const c = cellIdx(0, 0);
    gFire[c] = 200;
    const i = alone(0, 0);
    gBlock[c] = kind;
    for (let n = 0; n < (BURN.tick * TICKS) / DT; n++) {
      G.time += DT;
      zUpdate(DT);
    }
    expect(zStatusLeft(i, 'burn')).toBe(0);
    gFire[c] = 0;
  }
});

test('flooded low ground douses: no ignition', () => {
  for (let c = 0; c < NN; c++) gHeight[c] = BURN.douse - 0.1;
  cornerHeights();
  expect(lit(0, 0)).toBe(false);
});
