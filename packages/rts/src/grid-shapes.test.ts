// line4: connected, end to end, capped; eachDiscCell: the disc's cells in row order, clipped to the grid.
import { expect, test } from 'vitest';
import { eachDiscCell, line4 } from './grid-shapes.ts';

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
