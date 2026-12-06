// Map grid rules: the camp starts clear, the border is forest, wood is always near the camp.
import { expect, test } from 'vitest';
import { blockedAt, CELL, cellIdx, gBlock, HALF, trees } from './grid.ts';

test('camp area is clear and the map border is forest', () => {
  for (let x = -15; x <= 15; x++) expect(blockedAt(x, 0)).toBe(false);
  for (let x = -HALF; x < HALF; x += 7) expect(blockedAt(x + 0.5, -HALF + 0.5)).toBe(true);
  expect(blockedAt(HALF + 1, 0)).toBe(true);
});

test('every tree blocks its cell and wood exists 22-28 m from the camp', () => {
  expect(trees.length).toBeGreaterThan(1000);
  for (const t of trees) expect(gBlock[t.c]).toBe(CELL.tree);
  const near = trees.filter((t) => Math.hypot(t.x, t.z) < 30).length;
  expect(near).toBeGreaterThan(20);
  expect(cellIdx(0, 0)).toBeGreaterThan(0);
});
