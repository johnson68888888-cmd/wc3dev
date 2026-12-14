// Wells (well.ts): a finished well puts out burning trees and ground within WELL.r m on each fire tick and cools the
// flammable buildings in range; fire beyond the radius, or around an unfinished well, burns on.
import { beforeEach, expect, test } from 'vitest';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import { FIRE } from '../data/fire.ts';
import { WELL } from '../data/well.ts';
import { freeNearFp, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { CELL, cellIdx, gBlock, gFire, HALF } from '../world/grid.ts';
import { bBurning, igniteBuilding } from './building-fire.ts';
import { GROUND_TICKS } from './fire-spread.ts';
import { wellStep } from './well.ts';

/** Puts the clock just over a fire tick and runs one well step. */
function tick(): void {
  const dt = 0.05;
  G.time = Math.ceil(G.time / FIRE.tick + 1) * FIRE.tick + dt / 2;
  wellStep(dt);
}

let x = 0;
beforeEach(() => {
  freshGame(true);
  EV.clear();
  x = Math.min(40, HALF - 3 * WELL.r);
  openGround(x, 0, 2 * WELL.r + 4);
});

const well = (done = true): Building => placeBuilding('well', ...freeNearFp('well', x, 0), done);

/** Cell `dz` m north of b, set to `block` and burning `ticks` fire ticks. */
function burning(b: Building, dz: number, block: number, ticks: number): number {
  const c = cellIdx(b.x, b.z + dz);
  gBlock[c] = block;
  gFire[c] = ticks;
  return c;
}

test('a well puts out a burning tree and ground inside its radius; the tree stands, fire outside burns on', () => {
  const w = well();
  const tree = burning(w, WELL.r - 1, CELL.tree, WELL.cut);
  const ground = burning(w, -(WELL.r - 1), CELL.free, WELL.cut);
  const far = burning(w, WELL.r + 2, CELL.tree, WELL.cut);
  tick();
  expect([gFire[tree], gFire[ground], gFire[far]]).toEqual([0, 0, WELL.cut]);
  expect(gBlock[tree]).toBe(CELL.tree);
  let doused = 0;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.treeDoused && EV.id[i] === tree) doused++;
  expect(doused).toBe(1);
});

test('a well under construction douses nothing', () => {
  const w = well(false);
  const tree = burning(w, 2, CELL.tree, WELL.cut);
  tick();
  expect(gFire[tree]).toBe(WELL.cut);
});

test('a well cools a heated building in range by WELL.cool per s, not one beyond it', () => {
  const w = well();
  const near = placeBuilding('house', w.x + WELL.r - 2, w.z, true);
  const far = placeBuilding('house', w.x - WELL.r - 3, w.z, true);
  near.heat = 0.5;
  far.heat = 0.5;
  tick();
  expect(near.heat).toBeCloseTo(0.5 - WELL.cool * FIRE.tick);
  expect(far.heat).toBe(0.5);
});

test('in the running sim a lit tree inside the radius is saved, one outside burns down', () => {
  const w = well();
  const ticks = Math.round(FIRE.burn / FIRE.tick);
  const tree = burning(w, WELL.r - 1, CELL.tree, ticks);
  const far = burning(w, WELL.r + 3, CELL.tree, ticks);
  runSim(FIRE.burn + 1);
  expect([gBlock[tree], gFire[tree]]).toEqual([CELL.tree, 0]);
  expect(gBlock[far]).not.toBe(CELL.tree);
});

test('a burning house in range goes out within ceil(GROUND_TICKS / cut) ticks, keeping more hp than its twin', () => {
  const w = well();
  const near = placeBuilding('house', w.x + WELL.r - 2, w.z, true);
  const far = placeBuilding('house', w.x - WELL.r - 3, w.z, true);
  igniteBuilding(near);
  igniteBuilding(far);
  expect([bBurning(near), bBurning(far)]).toEqual([true, true]);
  const ticks = Math.ceil(GROUND_TICKS / WELL.cut);
  for (let i = 0; i < ticks; i++) tick();
  expect(bBurning(near)).toBe(false);
  expect(near.heat).toBe(0);
  expect(bBurning(far)).toBe(true);
  runSim(FIRE.burn);
  expect(near.alive && !bBurning(near)).toBe(true);
  expect(near.hp).toBeGreaterThan(far.alive ? far.hp : 0);
});

test('one wellStep quenches a burning and cools a heated house in range, leaves one beyond WELL.r alone', () => {
  const w = well();
  const burn = placeBuilding('house', w.x + WELL.r - 2, w.z, true);
  const warm = placeBuilding('house', w.x - WELL.r + 2, w.z, true);
  const far = placeBuilding('house', w.x, w.z - WELL.r - 4, true);
  igniteBuilding(burn);
  igniteBuilding(far);
  warm.heat = 0.5;
  const farHeat = far.heat;
  const farFire = far.cells.map((c) => gFire[c]);
  const burnFire = burn.cells.map((c) => gFire[c]);
  tick();
  expect(burn.cells.map((c) => gFire[c])).toEqual(burnFire.map((f) => Math.max(0, f - WELL.cut)));
  expect(warm.heat).toBeCloseTo(0.5 - WELL.cool * FIRE.tick);
  expect([far.heat, far.cells.map((c) => gFire[c])]).toEqual([farHeat, farFire]);
});
