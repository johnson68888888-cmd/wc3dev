// Tests: grid hash finds exactly the points within the radius (same as brute force), via each and gather.
import { expect, it } from 'vitest';
import { rng } from './math.ts';
import { createGridHash } from './spatial-hash.ts';

it('matches brute force', () => {
  const r = rng(3);
  const n = 500;
  const xs = Float32Array.from({ length: n }, () => r() * 100 - 50);
  const zs = Float32Array.from({ length: n }, () => r() * 100 - 50);
  const g = createGridHash({ cell: 4, minX: -50, minZ: -50, cols: 25, rows: 25 });
  g.build(n, xs, zs);
  for (const [x, z, rad] of [
    [0, 0, 7],
    [-49, 30, 12],
    [60, 60, 15],
  ] as const) {
    const got: number[] = [];
    g.each(x, z, rad, (i) => got.push(i));
    const want = [...xs.keys()].filter((i) => (xs[i] - x) ** 2 + (zs[i] - z) ** 2 <= rad * rad);
    expect(got.sort((a, b) => a - b)).toEqual(want);
    const n = g.gather(x, z, rad);
    expect([...g.hits.subarray(0, n)].sort((a, b) => a - b)).toEqual(want);
    for (let k = 0; k < n; k++) {
      const i = g.hits[k];
      expect(g.hitD2[k]).toBe((xs[i] - x) ** 2 + (zs[i] - z) ** 2);
    }
  }
});

it('skips indices at or above the limit', () => {
  const g = createGridHash({ cell: 1, minX: 0, minZ: 0, cols: 4, rows: 4 });
  g.build(3, [1, 1, 1], [1, 1, 1]);
  const got: number[] = [];
  g.each(1, 1, 1, (i) => got.push(i), 2);
  expect(got.sort()).toEqual([0, 1]);
  expect(g.gather(1, 1, 1, 2)).toBe(2);
});

it('measures distances from the positions at build time', () => {
  const g = createGridHash({ cell: 1, minX: 0, minZ: 0, cols: 4, rows: 4 });
  const xs = [1, 3];
  g.build(2, xs, [1, 1]);
  xs[1] = 1;
  expect(g.gather(1, 1, 1)).toBe(1);
});

it('allows a query from inside an each visitor', () => {
  const g = createGridHash({ cell: 1, minX: 0, minZ: 0, cols: 8, rows: 8 });
  g.build(4, [1, 1.5, 6, 6.5], [1, 1, 6, 6]);
  const pairs: string[] = [];
  g.each(1, 1, 1, (i) => {
    g.each(6, 6, 1, (j) => pairs.push(`${i}-${j}`));
    g.gather(6, 6, 1);
  });
  expect(pairs.sort()).toEqual(['0-2', '0-3', '1-2', '1-3']);
});

it('keeps points exactly at the radius and drops those just past it', () => {
  const g = createGridHash({ cell: 2, minX: 0, minZ: 0, cols: 4, rows: 4 });
  g.build(4, [1, 3, 1, 1.5], [1, 1, 3.000001, 1]);
  expect([...g.hits.subarray(0, g.gather(1, 1, 2))].sort()).toEqual([0, 1, 3]);
  expect(g.gather(1, 1, 2, 1)).toBe(1);
});
