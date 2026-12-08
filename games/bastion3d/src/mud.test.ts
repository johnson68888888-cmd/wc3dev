// Mud (slope-speed.ts): wet ground slows soldiers and zombies outside the snow biome; dry ground and snow do not.
import { beforeEach, expect, test } from 'vitest';
import { DEFAULT_MAP } from './data/map.ts';
import { MUD } from './data/mud.ts';
import { ZTYPE } from './data/zombies.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { CELL, gBlock, gHeight, NN } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { slopeSpeed, zombieSlope } from './slope-speed.ts';
import { Z, zSpawn } from './zombies.ts';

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
