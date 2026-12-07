// Map grid rules: the camp starts clear, the border is forest, wood is always near the camp; bodies slide along walls.
import { beforeAll, expect, test } from 'vitest';
import { DEFAULT_MAP, FOREST, GROVES } from './data/map.ts';
import { blockedAt, CELL, cellIdx, gBlock, HALF, SLIDE, slideBody, trees } from './grid.ts';
import { genMap } from './map-gen.ts';

beforeAll(() => genMap(DEFAULT_MAP));

test('camp area is clear and the map border is forest', () => {
  expect(trees.some((t) => Math.hypot(t.x, t.z) < FOREST.clearR - 1)).toBe(false);
  for (let x = -HALF; x < HALF; x += 7) expect(blockedAt(x + 0.5, -HALF + 0.5)).toBe(true);
  expect(blockedAt(HALF + 1, 0)).toBe(true);
});

test('every tree blocks its cell and the groves put wood near the camp', () => {
  expect(trees.length).toBeGreaterThan(1000);
  for (const t of trees) expect(gBlock[t.c]).toBe(CELL.tree);
  const near = trees.filter((t) => Math.hypot(t.x, t.z) < GROVES.r + 5).length;
  expect(near).toBeGreaterThan(20 * GROVES.count);
  expect(cellIdx(0, 0)).toBeGreaterThan(0);
});

/** Slides a 0.3 m body from (x, z) by (mx, mz); returns where it ends. */
function slid(x: number, z: number, mx: number, mz: number): [number, number] {
  SLIDE.set([x, z, mx, mz, 0.3]);
  slideBody();
  return [SLIDE[0], SLIDE[1]];
}

test('sliding collision stops the axis that runs into a blocked cell and keeps the other', () => {
  const c = cellIdx(3.5, 0.5);
  gBlock[c] = CELL.building;
  expect(slid(2.5, 0.5, 0.5, 0)).toEqual([2.5, 0.5]);
  expect(slid(2.5, 0.5, 0.5, 0.25)).toEqual([2.5, 0.75]);
  expect(slid(2.5, 0.5, -0.5, 0)).toEqual([2, 0.5]);
  gBlock[c] = CELL.free;
  expect(slid(2.5, 0.5, 0.5, 0)).toEqual([3, 0.5]);
});
