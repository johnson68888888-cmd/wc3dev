// Mud (slope-speed.ts): wet ground slows soldiers and zombies outside the snow biome; dry ground and snow do not.
import { beforeEach, expect, test } from 'vitest';
import { bossStep } from './boss.ts';
import { BOSS, bossSpawned } from './boss-state.ts';
import { DEFAULT_MAP } from './data/map.ts';
import { MUD } from './data/mud.ts';
import { ZTYPE } from './data/zombies.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { CELL, gBlock, gHeight, NN } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { slopeSpeed, zombieSlope } from './slope-speed.ts';
import { Z, zId, zSpawn } from './zombies.ts';

function flat(): void {
  for (let c = 0; c < NN; c++) {
    gBlock[c] = CELL.free;
    gHeight[c] = 0;
  }
  cornerHeights();
}

const u = new Float64Array(3);
function zSpeed(): number {
  u[0] = 1;
  u[1] = 0;
  zombieSlope(0, u);
  return u[2];
}

function setup(biome: 'temperate' | 'snow', wet: number): void {
  newGame(1, 5, { ...DEFAULT_MAP, biome });
  flat();
  G.wet = wet;
  zSpawn(ZTYPE.walker, 0, 0);
  expect(Z.n).toBeGreaterThan(0);
}

beforeEach(() => setup('temperate', 0));

test('wet ground slows soldiers and zombies by 1 - slow * wet', () => {
  setup('temperate', 1);
  expect(slopeSpeed(0, 0, 1, 0)).toBeCloseTo(1 - MUD.slow, 6);
  expect(slopeSpeed(0, 0, 0, 0)).toBeCloseTo(1 - MUD.slow, 6);
  expect(zSpeed()).toBeCloseTo(1 - MUD.slow, 6);
  G.wet = 0.5;
  expect(slopeSpeed(0, 0, 1, 0)).toBeCloseTo(1 - MUD.slow / 2, 6);
});

test('dry ground does not slow', () => {
  expect(slopeSpeed(0, 0, 1, 0)).toBe(1);
  expect(zSpeed()).toBe(1);
});

test('snow biome has no mud even when wet', () => {
  setup('snow', 1);
  expect(slopeSpeed(0, 0, 1, 0)).toBe(1);
  expect(zSpeed()).toBe(1);
});

/** Distance the boss walks in one step on flat free ground. */
function bossWalk(biome: 'temperate' | 'snow', wet: number): number {
  setup(biome, wet);
  const i = zSpawn(ZTYPE.boss, 30, 30, true);
  G.bossId = zId(i);
  bossSpawned();
  BOSS.act = 'walk';
  BOSS.roarT = -1e9;
  BOSS.atkCd = 1e9;
  Z.yaw[i] = Math.atan2(-30, -30);
  const x0 = Z.x[i];
  const z0 = Z.z[i];
  bossStep(i, 0.05);
  return Math.hypot(Z.x[i] - x0, Z.z[i] - z0);
}

test('the boss walks 1 - slow of the dry distance on wet ground, the same in snow', () => {
  const dry = bossWalk('temperate', 0);
  expect(dry).toBeGreaterThan(0);
  expect(bossWalk('temperate', 1)).toBeCloseTo(dry * (1 - MUD.slow), 6);
  expect(bossWalk('snow', 1)).toBe(dry);
});
