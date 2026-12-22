// Splash knockback: zombies hit by zDamageArea are shoved away from the blast centre.
import { beforeEach, expect, test } from 'vitest';
import { KNOCK } from '../data/knockback.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { newGame } from '../sim/game.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { zDamageArea } from './zombie-damage.ts';
import { knockShove, SHOVE } from './zombie-knock.ts';
import { Z, zIndex, zSpawn } from './zombies.ts';

const R = 3;
const spawn = (type: (typeof ZTYPE)[keyof typeof ZTYPE], x: number, z: number): number => {
  const i = zSpawn(type, X0 + x, Z0 + z);
  Z.hp[i] = Z.mhp[i] = 1e6;
  zIndex();
  return i;
};
const X0 = 20;
const Z0 = 20;
const blast = (): number => zDamageArea(X0, Z0, R, 1, 'normal');

beforeEach(() => {
  newGame(1, 5);
  freshGame(true);
  for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) gBlock[cellIdx(X0 + dx, Z0 + dz)] = CELL.free;
});

test('a walker 1 m from the centre is shoved straight away from it, by the formula', () => {
  const i = spawn(ZTYPE.walker, 1, 0);
  blast();
  const want = KNOCK.dist * (1 - 1 / R) * (1 - ZT[ZTYPE.walker].rad / KNOCK.heavyRad);
  expect(Z.x[i]).toBeCloseTo(X0 + 1 + want, 4);
  expect(Z.z[i]).toBeCloseTo(Z0, 4);
});

test('a walker at the splash edge barely moves, and less than one closer in', () => {
  const edge = spawn(ZTYPE.walker, R - 0.01, 0);
  const near = spawn(ZTYPE.walker, 0, -1);
  blast();
  const moved = Z.x[edge] - (X0 + R - 0.01);
  expect(moved).toBeGreaterThan(0);
  expect(moved).toBeLessThan(0.02);
  expect(Z0 - 1 - Z.z[near]).toBeGreaterThan(moved);
});

test('a wall cell blocks the move', () => {
  const i = spawn(ZTYPE.walker, 1.7, 0);
  const x0 = Z.x[i];
  gBlock[cellIdx(X0 + 2.5, Z0)] = CELL.cliff;
  blast();
  expect(Z.x[i]).toBe(x0);
  expect(Z.z[i]).toBe(Z0);
});

test('a one-cell wall crossed by the shove (not its end cell) leaves the zombie before it', () => {
  const k = KNOCK as { dist: number };
  const dist0 = k.dist;
  k.dist = 4;
  try {
    const i = spawn(ZTYPE.walker, 0.8, 0);
    const x0 = Z.x[i];
    gBlock[cellIdx(X0 + 1.5, Z0)] = CELL.cliff;
    blast();
    expect(Z.x[i]).toBe(x0);
    knockShove(0.8, 0, R, ZT[ZTYPE.walker].rad);
    expect(x0 + SHOVE.x).toBeGreaterThan(X0 + 2);
    gBlock[cellIdx(X0 + 1.5, Z0)] = CELL.free;
    blast();
    expect(Z.x[i]).toBeCloseTo(x0 + SHOVE.x, 6);
  } finally {
    k.dist = dist0;
  }
});

test('the boss and fat zombies are not moved', () => {
  const boss = spawn(ZTYPE.boss, 0, 1);
  const fat = spawn(ZTYPE.fat, 1, 0);
  blast();
  expect([Z.x[boss], Z.z[boss]]).toEqual([X0, Z0 + 1]);
  expect([Z.x[fat], Z.z[fat]]).toEqual([X0 + 1, Z0]);
});

test('knockShove: zero at the centre, outside the radius and for heavy bodies', () => {
  expect(knockShove(0, 0, R, 0.3)).toBe(0);
  expect(knockShove(3, 0, R, 0.3)).toBe(0);
  expect(knockShove(1, 0, R, KNOCK.heavyRad)).toBe(0);
  expect(knockShove(1, 0, R, 0.3)).toBeGreaterThan(0);
  expect(knockShove(0.01, 0, R, 0.3)).toBeLessThanOrEqual(KNOCK.dist);
  expect(SHOVE.z).toBe(0);
});
