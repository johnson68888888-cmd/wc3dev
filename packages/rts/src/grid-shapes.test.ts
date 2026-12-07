// line4: connected, end to end, capped; eachDiscCell: the disc's cells in row order, clipped to the grid;
// neighbours: 4-neighbours and the 3 × 3 block stay on the grid.
import { expect, test } from 'vitest';
import { each4, eachDiscCell, line4, some4, someAround } from './grid-shapes.ts';

test('line4: 4-connected cells from end to end, capped at max', () => {
  const out = new Int32Array(400);
  const n = line4(10, 10, 13, 12, out);
  expect(n).toBe(6);
  expect([out[0], out[1], out[2 * n - 2], out[2 * n - 1]]).toEqual([10, 10, 13, 12]);
  for (let k = 1; k < n; k++)
    expect(Math.abs(out[2 * k] - out[2 * k - 2]) + Math.abs(out[2 * k + 1] - out[2 * k - 1])).toBe(1);
  expect(line4(0, 0, 500, 0, out)).toBe(200);
  expect(line4(0, 0, 500, 0, out, 7)).toBe(7);
});

test('eachDiscCell: cells within r in row order, clipped at the grid edge', () => {
  const cells: number[] = [];
  eachDiscCell(10, 0, 5, 1.5, (c) => cells.push(c));
  // (dx, dz) with dx² + dz² <= 2.25 around (0, 5), x < 0 clipped
  expect(cells).toEqual([40, 41, 50, 51, 60, 61]);
  const all: number[] = [];
  eachDiscCell(5, 2, 2, 9, (c) => all.push(c));
  expect(all).toEqual([...Array(25).keys()]);
});

test('each4 / some4 / someAround: neighbours on the grid only', () => {
  const got: number[] = [];
  each4(4, 0, (o) => got.push(o));
  expect(got).toEqual([1, 4]);
  got.length = 0;
  each4(4, 5, (o) => got.push(o));
  expect(got).toEqual([4, 6, 1, 9]);
  expect(some4(4, 3, (o) => o === 4)).toBe(false);
  expect(some4(4, 3, (o) => o === 7)).toBe(true);
  const block: number[] = [];
  someAround(4, 15, (o) => block.push(o) < 0);
  expect(block).toEqual([10, 11, 14, 15]);
});
