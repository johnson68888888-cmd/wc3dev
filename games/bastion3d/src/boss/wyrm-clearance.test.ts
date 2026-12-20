// The flight envelope follows hills, clears trees under either wing and eases in before reaching them.
import { expect, test } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { allocGrid, CELL, cellIdx, gBlock, gHeight } from '../world/grid.ts';
import { flightFloor } from './wyrm-clearance.ts';

test('banked full-size wyrm clears a tree on high ground even at the bottom of the stroke', () => {
  allocGrid(DEFAULT_MAP);
  const c = cellIdx(0, 0);
  gBlock[c] = CELL.tree;
  gHeight[c] = 3;
  const y = (x: number, z: number) => flightFloor(x, z, 0, 5.8);
  for (const offset of [-13, 0, 13]) {
    expect(y(offset, 0) - 5.9 - 0.29).toBeGreaterThan(3 + 5.8);
    expect(y(0, offset) - 5.9 - 0.29).toBeGreaterThan(3 + 5.8);
  }
  expect(y(24, 0)).toBeLessThan(y(19, 0));
  expect(y(19, 0)).toBeLessThan(y(14, 0));
  gBlock[c] = CELL.free;
  expect(y(0, 0)).toBeCloseTo(y(24, 0) + 3);
});
