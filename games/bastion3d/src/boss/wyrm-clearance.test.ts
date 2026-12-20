// Compare the sampled wing and tail clearances with terrain in the same local coordinate frame.
import { beforeEach, expect, test } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { WYRM_FLIGHT as F } from '../data/summon-fx.ts';
import { SOUL_LOOK, SUMMON_GROWTH } from '../data/summon-growth.ts';
import { allocGrid, CELL, cellIdx, gBlock, gHeight } from '../world/grid.ts';
import { flightFloor } from './wyrm-clearance.ts';

const full = 1 + SUMMON_GROWTH.souls.max * SOUL_LOOK.size;
const floor = (x: number, z: number, yaw = 0, bank: number = F.roll, height = 5.8, scale = full) =>
  flightFloor(x + 0.5, z + 0.5, 0, yaw, bank, scale, () => height);

beforeEach(() => allocGrid(DEFAULT_MAP));

test('over open ground the wyrm only needs room for its actual size, roll and lowest wingbeat', () => {
  const level = floor(0, 0, 0, 0);
  expect(level).toBeLessThan(5.6);
  expect(level - 4.94 - 0.29).toBeGreaterThan(0);
  expect(floor(0, 0, 0, 0, 0, 1)).toBeLessThan(level);
  expect(floor(0, 0, 0, -F.roll)).toBeGreaterThan(level);
});

test('both banked wings clear a tree on a ridge, respond to individual tree height and lower after felling', () => {
  const c = cellIdx(0.5, 0.5);
  gBlock[c] = CELL.tree;
  gHeight[c] = 3;
  for (const x of [-3, 0, 3]) {
    expect(floor(x, -1.5) - 5.5 - 0.29).toBeGreaterThan(3 + 5.8);
  }
  expect(floor(0, 0) - floor(0, 0, 0, F.roll, 3)).toBeCloseTo(2.8);
  gBlock[c] = CELL.free;
  expect(floor(0, 0)).toBeCloseTo(floor(24, 0) + 3);
});

test('clearing beside a forest stays low until the wing approaches or the tail swings over the trees', () => {
  gBlock[cellIdx(0.5, 0.5)] = CELL.tree;
  const clear = floor(24, 0);
  expect(floor(13, 0)).toBeCloseTo(clear);
  expect(floor(9, 0)).toBeGreaterThan(clear);
  expect(floor(9, 0)).toBeLessThan(floor(4, 0));
  const tail = floor(0, 13);
  expect(tail - 4.1 - 0.29).toBeGreaterThan(5.8);
  expect(tail).toBeCloseTo(floor(13, 0, Math.PI / 2));
  expect(tail).toBeLessThan(floor(0, 0));
  expect(floor(0, -13)).toBeCloseTo(clear);
});
