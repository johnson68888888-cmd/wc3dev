// Map grid rules: the camp starts clear, the border is forest, wood is always near the camp; bodies slide along walls.
import { beforeAll, expect, test } from 'vitest';
import { DEFAULT_MAP, FOREST, GROVES } from '../data/map.ts';
import {
  blockedAt,
  CELL,
  cellIdx,
  gBlock,
  gFire,
  gFireWords,
  gGate,
  HALF,
  hordeBlocked,
  N,
  SLIDE,
  slideBody,
  trees,
} from './grid.ts';
import { genMap } from './map-gen.ts';

beforeAll(() => genMap(DEFAULT_MAP));

test('camp area is clear and the map border is forest', () => {
  expect(trees.some((t) => Math.hypot(t.x, t.z) < FOREST.clearR - 1)).toBe(false);
  for (let x = -HALF; x < HALF; x += 7) expect(blockedAt(x + 0.5, -HALF + 0.5)).toBe(true);
  expect(blockedAt(HALF + 1, 0)).toBe(true);
});

test('ground beyond the edge is blocked for the horde, whatever stands in the row it would wrap round to', () => {
  gGate[N + 60] = 2; // a colony building, open to its own side
  expect(hordeBlocked(N + 60, 0)).toBe(true);
  gGate[N + 60] = 0;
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

test('gFireWords aliases gFire after a map change', () => {
  const check = (): void => {
    expect(gFireWords.buffer).toBe(gFire.buffer);
    expect(gFireWords.length).toBe(gFire.length >> 2);
    gFire[5] = 3;
    expect(gFireWords[1]).not.toBe(0);
    gFire[5] = 0;
  };
  check();
  const before = gFire;
  genMap({ ...DEFAULT_MAP });
  expect(gFire).not.toBe(before);
  check();
});
