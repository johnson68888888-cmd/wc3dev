// Wind drift of shots: stones land downwind of the zombie, arrows only once their target is gone.

import { beforeEach, expect, test, vi } from 'vitest';
import { WIND_PROJ } from '../data/proj-wind.ts';
import { SHOTS } from '../data/shots.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { fireProj, P, stepProjs } from './projectiles.ts';

const wind = vi.hoisted(() => ({ dir: 0, amp: 0 }));
vi.mock('../weather/wind-sim.ts', () => ({ windAt: () => wind }));

const SX = 10;
const SZ = 10;
const DIST = 30;
const STONE_Y = 2.8;

beforeEach(() => {
  freshGame();
  wind.dir = 0;
  wind.amp = 0;
});

/** Fires a stone from (SX, SZ) at a zombie DIST m along x; returns the shot's landing point x, z. */
function stoneAim(): [number, number] {
  const zi = zSpawn(ZTYPE.walker, SX + DIST, SZ, false);
  fireProj(SX, STONE_Y, SZ, zi, 1, 'normal', { ...SHOTS.stone, splash: 3 });
  return [P.tx[0], P.tz[0]];
}

test('a stone fired downwind lands farther along the wind than the same shot in no wind', () => {
  const calm = stoneAim();
  P.clear();
  Z.n = 0;
  wind.amp = 0.8;
  wind.dir = 0;
  const windy = stoneAim();
  expect(windy[0] - calm[0]).toBeCloseTo(DIST * WIND_PROJ.stone.k * 0.8, 6);
  expect(windy[1]).toBeCloseTo(calm[1], 6);
});

test('a stone in flight keeps its drift while following a moving target', () => {
  wind.amp = 1;
  wind.dir = Math.PI / 2;
  const zi = zSpawn(ZTYPE.walker, SX + DIST, SZ, false);
  fireProj(SX, STONE_Y, SZ, zi, 1, 'normal', { ...SHOTS.stone, splash: 3 });
  stepProjs(0.05);
  expect(P.tx[0]).toBeCloseTo(Z.x[zi], 6);
  expect(P.tz[0] - Z.z[zi]).toBeCloseTo(DIST * WIND_PROJ.stone.k, 6);
});

test('an arrow with zero wind is unchanged, and homing arrows are not shifted', () => {
  const zi = zSpawn(ZTYPE.walker, SX + DIST, SZ, false);
  fireProj(SX, SHOTS.arrowY, SZ, zi, 1, 'normal', SHOTS.arrow);
  stepProjs(0.05);
  expect([P.tx[0], P.tz[0]]).toEqual([Z.x[zi], Z.z[zi]]);
  P.clear();
  wind.amp = 1;
  fireProj(SX, SHOTS.arrowY, SZ, zi, 1, 'normal', SHOTS.arrow);
  stepProjs(0.05);
  expect([P.tx[0], P.tz[0]]).toEqual([Z.x[zi], Z.z[zi]]);
});

test('an arrow whose target died drifts downwind once, less than a stone would', () => {
  wind.amp = 1;
  const zi = zSpawn(ZTYPE.walker, SX + DIST, SZ, false);
  fireProj(SX, SHOTS.arrowY, SZ, zi, 1, 'normal', SHOTS.arrow);
  zKill(zi);
  const x = Z.x[zi];
  stepProjs(0.05);
  stepProjs(0.05);
  expect(P.tx[0] - x).toBeCloseTo(DIST * WIND_PROJ.arrow.k, 6);
  expect(WIND_PROJ.arrow.k).toBeLessThan(WIND_PROJ.stone.k);
});
