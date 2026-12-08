// Path rules: walkers reach the camp, detour through gaps, break walls, fat zombies squeeze through tree gaps;

import { expect, test } from 'vitest';
import { ANIM } from './anim-mode.ts';
import { BLD } from './buildings.ts';
import { ZTYPE } from './data/zombies.ts';
import { astar, computeFlow, fDist, fNext } from './flow.ts';
import { CELL, cellIdx, gBld, gBlock, HALF, N } from './grid.ts';
import { freeNear, freshGame, runSim, wallRing } from './test-fixtures.ts';
import { Z, ZSTATE, zSpawn } from './zombies.ts';

test('a walker 40 m out reaches the camp and attacks', () => {
  freshGame(true);
  zSpawn(ZTYPE.walker, ...freeNear(42, 8), true);
  expect(runSim(60, () => Z.mode[0] === ANIM.attack)).toBe(true);
});

test('the path detours through a gap in a stone wall instead of breaking it', () => {
  freshGame();
  wallRing('swall', 88, 88, 104, 104, (x, z) => x === 104 && z >= 95 && z <= 97);
  computeFlow();
  let c = cellIdx(...freeNear(0, 30));
  let walls = 0;
  for (let steps = 0; c >= 0 && fNext[c] >= 0 && steps < 500; steps++) {
    c = fNext[c];
    if (gBlock[c] === CELL.building && BLD[gBld[c]].def.wall) walls++;
    if (fDist[c] === 0) break;
  }
  expect(walls).toBe(0);
});

test('a closed palisade ring stays reachable; walkers break in', () => {
  freshGame(true);
  const ring = wallRing('wall', 89, 89, 103, 103);
  computeFlow();
  expect(fDist[cellIdx(...freeNear(0, 30))]).toBeLessThan(Number.POSITIVE_INFINITY);
  for (let k = 0; k < 6; k++) zSpawn(ZTYPE.walker, ...freeNear(-1 + k * 0.5, 16), true);
  expect(runSim(90, () => ring.some((b) => !b.alive))).toBe(true);
  const inside = () => {
    for (let i = 0; i < Z.n; i++)
      if (Math.abs(Z.x[i]) < 6.5 && Math.abs(Z.z[i]) < 6.5 && Z.state[i] === ZSTATE.active) return true;
    return false;
  };
  expect(runSim(30, inside)).toBe(true);
});

test('a soldier path crosses the map', () => {
  freshGame();
  const [tx, tz] = freeNear(-80, -80);
  const path = astar(...freeNear(3, 3), tx, tz);
  expect(path?.at(-1)).toEqual([tx, tz]);
});

test('an order past a closed wall ring ends at the nearest cell inside it', () => {
  freshGame();
  wallRing('swall', 89, 89, 103, 103);
  // the ring's east side is cell 103 (x 7.5): a target at x 10 is cut off from the camp
  const path = astar(...freeNear(3, 0), 10, 0.5);
  expect(path?.at(-1)).toEqual([6.5, 0.5]);
  expect(astar(...freeNear(3, 0), 40, 0.5)).toBeNull();
});

test('a fat zombie facing a one-cell gap between trees squeezes through instead of wedging for good', () => {
  freshGame(true);
  const gx = HALF - 25;
  for (let iz = HALF - 22; iz <= HALF + 22; iz++)
    for (let ix = gx - 10; ix <= gx + 8; ix++) {
      const wall = ix === gx && iz !== HALF && Math.abs(iz - HALF) <= 20;
      gBlock[iz * N + ix] = wall ? CELL.tree : CELL.free;
    }
  computeFlow();
  zSpawn(ZTYPE.fat, gx - HALF - 5, 0.5, true);
  expect(runSim(40, () => Z.x[0] > gx - HALF + 3)).toBe(true);
});
