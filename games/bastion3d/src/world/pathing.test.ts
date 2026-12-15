// Path rules: walkers reach the camp, detour through gaps, break walls, fat zombies squeeze through tree gaps;

import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { BLD, bDamage, bDestroy, footprint, placeBuilding } from '../buildings/buildings.ts';
import { rubbleStep } from '../buildings/rubble.ts';
import { placeCheck } from '../buildings/tech.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { RUBBLE_LIFE } from '../data/rubble.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNear, freeNearFp, freshGame, runSim, wallRing } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { Z, ZSTATE, zSpawn } from '../zombies/zombies.ts';
import { astar, computeFlow, fDist, flowGridEdited, fNext } from './flow.ts';
import { CELL, cellIdx, fellTree, gBld, gBlock, HALF, N, NN } from './grid.ts';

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
  flowGridEdited();
  computeFlow();
  zSpawn(ZTYPE.fat, gx - HALF - 5, 0.5, true);
  expect(runSim(40, () => Z.x[0] > gx - HALF + 3)).toBe(true);
});

test('the cell of a felled tree joins the flow field, so a zombie standing there still finds the camp', () => {
  freshGame(true);
  computeFlow();
  // a forest-edge tree: the field reaches the cell beside it
  let c = -1;
  for (let k = N; k < NN && c < 0; k++) if (gBlock[k] === CELL.tree && fDist[k - 1] < Number.POSITIVE_INFINITY) c = k;
  fellTree(c);
  expect(staleCells()).toBe(0);
  expect(fDist[c]).toBeLessThan(Number.POSITIVE_INFINITY);
});

/** Cells where the field computeFlow keeps (re-reading changed buildings only) differs from one read in full. */
function staleCells(): number {
  computeFlow();
  const dist = fDist.slice();
  const next = fNext.slice();
  flowGridEdited();
  computeFlow();
  let bad = 0;
  for (let c = 0; c < dist.length; c++) bad += +(!Object.is(dist[c], fDist[c]) || next[c] !== fNext[c]);
  return bad;
}

test('the flow field re-reading only changed buildings equals one re-read in full', () => {
  freshGame(true);
  const ring = wallRing('wall', 89, 89, 103, 103);
  const r = rng(7);
  const stale: number[] = [];
  const check = (): void => {
    stale.push(staleCells());
  };
  const house = (): void => {
    placeBuilding('house', ...freeNearFp('house', (r() - 0.5) * 50, (r() - 0.5) * 50), true);
  };
  for (let round = 0; round < 6; round++) {
    for (let k = 0; k < 8; k++) {
      const w = ring[(r() * ring.length) | 0];
      if (w.alive) bDamage(w, w.mhp * r() * 0.5, 'normal');
    }
    check();
    house();
    house();
    check();
    const houses = BLD.filter((b) => b.alive && b.def.key === 'house');
    bDestroy(houses[(r() * houses.length) | 0], true);
    check();
  }
  // a load brings back other buildings under ids in use: the cells of both are re-read
  const before = saveGame();
  house();
  const after = saveGame();
  check();
  loadGame(before);
  check();
  house();
  check();
  loadGame(after);
  check();
  freshGame(true);
  check();
  expect(stale).toEqual(stale.map(() => 0));
});

test('a destroyed building leaves a rubble heap that blocks the flow and placing until it is cleared', () => {
  freshGame(true);
  G.rules = { ...G.rules, rubble: 'normal' };
  const [hx, hz] = freeNearFp('house', 30, 0);
  const house = placeBuilding('house', hx, hz, true);
  const c = house.cells[0];
  bDestroy(house);
  expect(gBlock[c]).toBe(CELL.rubble);
  expect(placeCheck(HUMAN, house.def, footprint(house.def, hx, hz), true)).not.toBe('');
  computeFlow();
  expect(fNext[c]).toBe(-1);
  expect(fDist[c]).toBe(Number.POSITIVE_INFINITY);
  expect(staleCells()).toBe(0);
  const half = RUBBLE_LIFE / 2;
  runSim(half);
  expect(gBlock[c]).toBe(CELL.rubble);
  runSim(half + 1);
  expect(gBlock[c]).toBe(CELL.free);
  expect(gBld[c]).toBe(-1);
  computeFlow();
  expect(fDist[c]).toBeLessThan(Number.POSITIVE_INFINITY);
  expect(staleCells()).toBe(0);
});

test('a fallen house frees its walkers and evicts units standing on the heap', () => {
  freshGame(true);
  const [hx, hz] = freeNearFp('house', 30, 0);
  const house = placeBuilding('house', hx, hz, true);
  zSpawn(ZTYPE.walker, hx + 0.3, hz - 0.4, true);
  const sol = uSpawn('ranger', hx - 0.5, hz + 0.5);
  bDestroy(house);
  computeFlow();
  const onHeap = (x: number, z: number): boolean => gBlock[cellIdx(x, z)] === CELL.rubble;
  expect(Z.n).toBe(BLD_RULES.houseZombies + 1);
  expect(onHeap(sol.x, sol.z)).toBe(false);
  sol.alive = false; // a live ranger would shoot the walkers
  const start = new Map<number, [number, number]>();
  for (let i = 0; i < Z.n; i++) {
    expect(onHeap(Z.x[i], Z.z[i])).toBe(false);
    expect(fNext[cellIdx(Z.x[i], Z.z[i])]).toBeGreaterThanOrEqual(0);
    start.set(Z.id[i], [Z.x[i], Z.z[i]]);
  }
  runSim(5);
  for (let i = 0; i < Z.n; i++) {
    const [x0, z0] = start.get(Z.id[i]) as [number, number];
    expect(Math.hypot(Z.x[i] - x0, Z.z[i] - z0)).toBeGreaterThan(1);
  }
});

test('walls and quiet demolitions leave no rubble; a saved heap comes back and clears on time', () => {
  freshGame(true);
  G.rules = { ...G.rules, rubble: 'normal' };
  const ring = wallRing('wall', 89, 89, 103, 103);
  bDestroy(ring[0]);
  expect(gBlock[ring[0].cells[0]]).toBe(CELL.free);
  const [hx, hz] = freeNearFp('house', 30, 0);
  const quiet = placeBuilding('house', hx, hz, true);
  bDestroy(quiet, true);
  expect(gBlock[quiet.cells[0]]).toBe(CELL.free);
  const [gx, gz] = freeNearFp('house', -30, 0);
  const house = placeBuilding('house', gx, gz, true);
  bDestroy(house);
  const saved = saveGame();
  freshGame(true);
  loadGame(saved);
  const c = house.cells[0];
  expect(gBlock[c]).toBe(CELL.rubble);
  rubbleStep(BLD, RUBBLE_LIFE + 1);
  expect(gBlock[c]).toBe(CELL.free);
});
