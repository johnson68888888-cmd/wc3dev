// Tests: grid hash finds exactly the points within the radius, same as brute force.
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
    const want = [...xs.keys()].filter((i) => ((xs[i] as number) - x) ** 2 + ((zs[i] as number) - z) ** 2 <= rad * rad);
    expect(got.sort((a, b) => a - b)).toEqual(want);
  }
});
