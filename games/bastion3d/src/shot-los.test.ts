// Shot line of sight: targets behind cliffs, trees or foreign buildings are skipped, and a flying shot that crosses a
// blocking cell is stopped (a splash bolt explodes there); high ground shoots over trees, walls and smoke don't block.
import { beforeEach, expect, test } from 'vitest';
import { BLD, placeBuilding } from './buildings.ts';
import { ATTACK_TYPES } from './data/damage.ts';
import { ZTYPE } from './data/zombies.ts';
import { CELL, gBld, gBlock, gHeight, gLevel, HALF, N } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { fireProj, P, stepProjs } from './projectiles.ts';
import { SHOT, SHOT_MIN, SHOT_RANGE, SHOT_X, SHOT_Z, zNearestClear } from './shot-los.ts';
import { gSmoke } from './smoke.ts';
import { freshGame, runSim } from './test-fixtures.ts';
import { SOL, uSpawn } from './units.ts';
import { clearLine } from './vision.ts';
import { Z, zIndex, zSpawn } from './zombies.ts';

const X = 50;
const cellOf = (x: number, z: number): number => Math.floor(z + HALF) * N + Math.floor(x + HALF);

/** Open ground around (X, 0), then a 1 m wall of `kind` at x = X + 4, z in -6..6. */
function scene(kind: number = CELL.tree): void {
  freshGame(true);
  for (let dz = -30; dz <= 30; dz++) {
    for (let dx = -30; dx <= 30; dx++) {
      const c = cellOf(X + dx, dz);
      gBlock[c] = dx === 4 && Math.abs(dz) <= 6 ? kind : CELL.free;
      gLevel[c] = 0;
      gBld[c] = -1;
      gHeight[c] = 0;
    }
  }
  cornerHeights();
}

/** An awake-not, tough zombie at (x, z); its row. */
function sleeper(x: number, z: number): number {
  const i = zSpawn(ZTYPE.walker, x, z, false);
  Z.hp[i] = Z.mhp[i] = 1e6;
  zIndex();
  return i;
}

/** Fires an arrow from (X, 0) at zombie row zi and flies it out. */
function shoot(zi: number, splash = 0): void {
  fireProj(X, 1.5, 0, zi, 10, ATTACK_TYPES[0], { spd: 40, splash, sound: false });
  for (let k = 0; k < 60 && P.n > 0; k++) stepProjs(0.05);
}

beforeEach(() => scene());

test('clearLine: open ground is clear, a tree wall between blocks, the sides and the target cell do not', () => {
  expect(clearLine(X, 0, X + 8, 0)).toBe(false);
  expect(clearLine(X, 0, X + 6, 12)).toBe(true);
  expect(clearLine(X, 0, X - 8, 0)).toBe(true);
  expect(clearLine(X, 0, X + 4.5, 0)).toBe(true); // the wall cell holds the target
  expect(clearLine(X + 1, 0, X + 8, 0)).toBe(false);
});

test("clearLine: a foreign non-wall building blocks, the shooter's own and a wall do not, smoke does not", () => {
  const b = placeBuilding('house', X + 5, 0, true);
  for (let dz = -6; dz <= 6; dz++) gBlock[cellOf(X + 4, dz)] = CELL.free;
  expect(clearLine(X, 0, X + 12, 0)).toBe(false);
  expect(clearLine(X, 0, X + 12, 0, b.id)).toBe(true);
  b.alive = false;
  for (const c of b.cells) gBlock[c] = CELL.free;
  const w = placeBuilding('wall', X + 5, 0, true);
  expect(BLD[w.id].def.wall).toBe(true);
  expect(clearLine(X, 0, X + 12, 0)).toBe(true);
  for (const c of w.cells) gBlock[c] = CELL.free;
  gSmoke[cellOf(X + 6, 0)] = 1;
  expect(clearLine(X, 0, X + 12, 0)).toBe(true);
});

test('clearLine: a cliff above the shooter blocks, at its level it does not; high ground shoots over trees', () => {
  for (let dz = -6; dz <= 6; dz++) {
    gBlock[cellOf(X + 4, dz)] = CELL.cliff;
    gLevel[cellOf(X + 4, dz)] = 1;
  }
  expect(clearLine(X, 0, X + 8, 0)).toBe(false);
  gLevel[cellOf(X, 0)] = 1;
  expect(clearLine(X, 0, X + 8, 0)).toBe(true);
  scene();
  expect(clearLine(X, 0, X + 8, 0)).toBe(false);
  for (let dz = -3; dz <= 3; dz++) for (let dx = -2; dx <= 2; dx++) gHeight[cellOf(X + dx, dz)] = 4;
  cornerHeights();
  expect(clearLine(X, 0, X + 8, 0)).toBe(true);
});

function nearestClear(x: number, z: number, range: number, skip: number): number {
  SHOT[SHOT_X] = x;
  SHOT[SHOT_Z] = z;
  SHOT[SHOT_RANGE] = range;
  SHOT[SHOT_MIN] = 0;
  return zNearestClear(skip);
}

test('target pick: the nearest zombie behind a tree wall is skipped for a clear one farther away', () => {
  sleeper(X + 6, 0);
  const clear = sleeper(X - 9, 0);
  expect(nearestClear(X, 0, 20, -1)).toBe(clear);
  expect(nearestClear(X, 0, 20, clear)).toBe(-1);
  expect(nearestClear(X, 0, 5, -1)).toBe(-1);
});

test('tower: shoots the clear zombie, never the one behind a tree wall', () => {
  const tower = placeBuilding('tower', X, 0, true);
  expect(tower.alive).toBe(true);
  const blocked = sleeper(X + 6, 0);
  const clear = sleeper(X - 8, 0);
  runSim(3);
  expect(Z.hp[blocked]).toBe(Z.mhp[blocked]);
  expect(Z.hp[clear]).toBeLessThan(Z.mhp[clear]);
});

test('soldier: a ranger holds fire on a zombie behind a tree wall', () => {
  uSpawn('ranger', X, 0);
  expect(SOL.some((s) => s.alive)).toBe(true);
  const blocked = sleeper(X + 6, 0);
  runSim(3);
  expect(Z.hp[blocked]).toBe(Z.mhp[blocked]);
  expect(P.n).toBe(0);
});

test('flight: an arrow into a tree wall is removed there, one on open ground lands', () => {
  const behind = sleeper(X + 8, 0);
  shoot(behind);
  expect(P.n).toBe(0);
  expect(Z.hp[behind]).toBe(Z.mhp[behind]);
  const open = sleeper(X - 8, 5);
  shoot(open);
  expect(Z.hp[open]).toBeLessThan(Z.mhp[open]);
});

test('flight: a splash bolt explodes at the block, hurting what stands there and not the target behind', () => {
  const near = sleeper(X + 3, 0);
  const behind = sleeper(X + 9, 0);
  shoot(behind, 2.5);
  expect(P.n).toBe(0);
  expect(Z.hp[near]).toBeLessThan(Z.mhp[near]);
  expect(Z.hp[behind]).toBe(Z.mhp[behind]);
});

test('flight: a high-ground shot flies over trees', () => {
  for (let dz = -3; dz <= 3; dz++) for (let dx = -2; dx <= 2; dx++) gHeight[cellOf(X + dx, dz)] = 4;
  cornerHeights();
  const behind = sleeper(X + 8, 0);
  shoot(behind);
  expect(Z.hp[behind]).toBeLessThan(Z.mhp[behind]);
});
