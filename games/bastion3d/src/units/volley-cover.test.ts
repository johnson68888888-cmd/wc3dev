// Cross-check the blocked-arc and whole-run rejection against one exact ray per eligible body.
import { hypot, rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { ZOMBIE, ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { canHit, FLOW_F, HUMAN, SUPPORT_F } from '../sim/faction.ts';
import { CELL, cellIdx, gBld, gBlock, gGate, gHeight, gLevel, HALF, LAYOUT } from '../world/grid.ts';
import { cornerHeights } from '../world/heights.ts';
import { clearLine } from '../world/vision.ts';
import { volleyMoved, volleyWindow } from '../zombies/volley.ts';
import {
  crowd,
  MAX_RAD,
  Z,
  ZSTATE,
  zClear,
  zGather,
  zHitD2,
  zHits,
  zIndex,
  zRemove,
  zSpawn,
} from '../zombies/zombies.ts';
import { MAX_RANGE_MUL } from './high-range.ts';
import { meleeNearest, meleeOpen } from './melee.ts';
import { SHOT, SHOT_MIN, SHOT_RANGE, SHOT_X, SHOT_Z, zInReach, zNearestClear } from './shot-los.ts';
import { uSpawn } from './units.ts';
import { zNearestExcept } from './z-nearest.ts';

function reference(skip: number, own: number, f: number): number {
  const x = SHOT[SHOT_X];
  const z = SHOT[SHOT_Z];
  const r = SHOT[SHOT_RANGE];
  const count = zGather(x, z, r * MAX_RANGE_MUL + MAX_RAD);
  let best = -1;
  let score = Number.POSITIVE_INFINITY;
  for (let k = 0; k < count; k++) {
    const i = zHits()[k];
    if (i === skip || i >= Z.n || Z.state[i] === ZSTATE.dying || !canHit(f, Z.f[i])) continue;
    const rad = ZT[Z.type[i]].rad;
    const d = Math.sqrt(zHitD2()[k]) - rad;
    if (d > r * MAX_RANGE_MUL || hypot(Z.x[i] - x, Z.z[i] - z) - rad < SHOT[SHOT_MIN]) continue;
    if (!zInReach(x, z, r, i) || !clearLine(x, z, Z.x[i], Z.z[i], own)) continue;
    const s = Z.state[i] === ZSTATE.dormant ? d * ZOMBIE.dormantFar + ZOMBIE.dormantAdd : d;
    if (s < score) {
      score = s;
      best = i;
    }
  }
  return best;
}

function cover(hills: boolean, x: number, z: number, dx: number, rand: () => number): void {
  const c = cellIdx(x + dx, z);
  if (c < 0 || gBlock[c] === CELL.building) return;
  if (hills && dx < 0) {
    gLevel[c] = 1;
    gHeight[c] = 5;
  }
  if (hills && dx === 0) gBlock[c] = CELL.cliff;
  else if (Math.abs(dx) % 8 === 3 || rand() < 0.17) gBlock[c] = CELL.tree;
}

function field(hills: boolean, x: number): number {
  zClear();
  gLevel.fill(0);
  gBlock.fill(CELL.free);
  gHeight.fill(0);
  gBld.fill(-1);
  const house = placeBuilding('house', x - 5, 2, true);
  placeBuilding('wall', x, 3, true);
  const rand = rng(99);
  for (let dz = -28; dz <= 28; dz++) for (let dx = -30; dx <= 30; dx++) cover(hills, x, dz, dx, rand);
  cornerHeights();
  for (let j = 0; j < 1400; j++) {
    const i = zSpawn(
      [ZTYPE.walker, ZTYPE.runner, ZTYPE.fat][j % 3],
      x + rand() * 36 - 18,
      rand() * 36 - 18,
      j % 5 !== 0,
    );
    if (j % 11 === 0) Z.state[i] = ZSTATE.dying;
    if (j % 7 === 0) Z.f[i] = SUPPORT_F;
  }
  zIndex();
  return house.id;
}

function drift(i: number, k: number): void {
  Z.x[i] += k;
  Z.z[i] -= k * 0.7;
  volleyMoved(i, crowd, Z);
}

function checkShot(j: number, building: number, centre: number, rand: () => number): boolean {
  const skip = Math.floor(rand() * Z.n);
  const own = j % 3 === 0 ? building : -2;
  const f = j % 4 === 0 ? FLOW_F : HUMAN;
  SHOT[SHOT_X] = centre + (j % 6 ? rand() * 16 - 8 : -4.5);
  SHOT[SHOT_Z] = j % 8 ? rand() * 16 - 8 : 2;
  SHOT[SHOT_RANGE] = [0.5, 2.8, 7, 12, 18, 29][j % 6];
  SHOT[SHOT_MIN] = j % 3 ? 0 : 2.2;
  const expected = reference(skip, own, f);
  const actual = zNearestClear(skip, own, f, j % 5);
  if (actual !== expected) throw Error(`Shot ${j}: got ${actual}, expected ${expected}`);
  return actual >= 0;
}

test.each(['flat', 'hills', 'edge'])('fast volleys match full rays over %s with displacement and swaps', (terrain) => {
  const rand = rng(102);
  freshGame(true);
  const centre = terrain === 'edge' ? HALF - 10 : 12;
  const building = field(terrain === 'hills', centre);
  let found = 0;
  try {
    for (let j = 0; j < 1000; j++) {
      if (j % 160 === 0) zIndex();
      if (j % 103 === 99) zRemove(1);
      volleyWindow(true);
      if (j % 11 === 5) drift(j, j % 13 === 0 ? 2.6 : 0.08);
      if (checkShot(j, building, centre, rand)) found++;
    }
    expect(found).toBeGreaterThan(100);
    expect(found).toBeLessThan(990);
  } finally {
    volleyWindow(false);
  }
});

function changeGate(k: number): void {
  if (k % 80 !== 0) return;
  const gate = k % 160 === 0 ? 1 : 2;
  for (let z = -12; z <= 12; z++) gGate[cellIdx(0, z)] = gate;
  LAYOUT.ver++;
}

test('mass melee finds the same first clear path across friendly and hostile gates after a push', () => {
  const rand = rng(898);
  freshGame(true);
  field(false, 0);
  const humans = uSpawn('guardsman', 0, 0, HUMAN);
  const other = uSpawn('hammer-guard', 0, 0, FLOW_F);
  zSpawn(ZTYPE.boss, 3, 2, true);
  zIndex();
  let found = 0;
  try {
    for (let k = 0; k < 850; k++) {
      changeGate(k);
      volleyWindow(true);
      if (k % 7 === 0) drift(k, k % 21 === 0 ? 4 : 0.19);
      const s = k % 2 ? humans : other;
      s.x = k % 8 ? rand() * 48 - 24 : -1.35;
      s.z = rand() * 24 - 12;
      const r = k % 5 === 0 ? 0.18 : 9;
      const expected = zNearestExcept(s.x, s.z, r, -1, (i) => meleeOpen(s, i), s.f);
      expect(meleeNearest(s, r)).toBe(expected);
      found += Number(expected >= 0);
    }
    expect(found).toBeGreaterThan(60);
    expect(found).toBeLessThan(800);
  } finally {
    volleyWindow(false);
  }
});
