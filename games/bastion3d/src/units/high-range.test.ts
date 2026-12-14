// High-ground range: pure rangeMul, and a ranger on a hill reaching a zombie just outside its flat range.
import { beforeEach, expect, test } from 'vitest';
import { HIGH_GROUND } from '../data/damage.ts';
import { HIGH_RANGE } from '../data/high-range.ts';
import { UDEF } from '../data/units.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { sight } from '../sim/game-state.ts';
import { CELL, gBld, gBlock, gHeight, gLevel, HALF, N } from '../world/grid.ts';
import { cornerHeights, groundY } from '../world/heights.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { MAX_RANGE_MUL, rangeMul } from './high-range.ts';
import { uSpawn } from './units.ts';

const X = 50;
const HILL = 4;
const cellOf = (x: number, z: number): number => Math.floor(z + HALF) * N + Math.floor(x + HALF);

test('rangeMul: flat 1, above > 1, below < 1, linear and capped at the high-ground diff', () => {
  expect(rangeMul(0)).toBe(1);
  expect(rangeMul(HILL)).toBeGreaterThan(1);
  expect(rangeMul(-HILL)).toBeLessThan(1);
  expect(rangeMul(HILL)).toBe(1 + HIGH_RANGE.bonus);
  expect(rangeMul(-HILL)).toBe(1 - HIGH_RANGE.penalty);
  expect(rangeMul(HIGH_GROUND.diff / 2)).toBeCloseTo(1 + HIGH_RANGE.bonus / 2, 10);
  expect(rangeMul(HIGH_GROUND.diff * 10)).toBe(MAX_RANGE_MUL);
});

function scene(hill: boolean): void {
  freshGame(true);
  for (let dz = -30; dz <= 30; dz++) {
    for (let dx = -30; dx <= 30; dx++) {
      const c = cellOf(X + dx, dz);
      gBlock[c] = CELL.free;
      gLevel[c] = 0;
      gBld[c] = -1;
      gHeight[c] = hill && Math.abs(dx) <= 2 && Math.abs(dz) <= 3 ? HILL : 0;
    }
  }
  cornerHeights();
}

/** A ranger at (X, 0) and a tough zombie just outside its flat range; whether the zombie got hurt. */
function rangerHits(hill: boolean): boolean {
  scene(hill);
  const s = uSpawn('ranger', X, 0);
  expect(groundY(s.x, s.z) >= (hill ? HIGH_GROUND.diff : 0)).toBe(true);
  const reach = UDEF.ranger.range * sight();
  const i = zSpawn(ZTYPE.walker, X + reach * (1 + HIGH_RANGE.bonus / 2) + ZT[ZTYPE.walker].rad, 0, false);
  Z.hp[i] = Z.mhp[i] = 1e6;
  zIndex();
  runSim(3);
  return Z.hp[i] < Z.mhp[i];
}

beforeEach(() => scene(false));

test('a ranger on flat ground cannot hit a zombie just outside its range', () => {
  expect(rangerHits(false)).toBe(false);
});

test('a ranger on a 4 m hill hits the same zombie', () => {
  expect(rangerHits(true)).toBe(true);
});
