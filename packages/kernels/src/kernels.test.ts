// The Rust kernels through their TypeScript entry: flow distances and wide-passage felling on small hand-made grids,
// noise over a map against the TypeScript one.
import { fbm3 } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { createFlowKernel, fbmGrid, widePaths } from './index.ts';

/** An n × n flow kernel with every cell open at cost 1, except `walls`. */
function field(n: number, walls: number[] = []) {
  const k = createFlowKernel(n);
  const w = n + 2;
  k.enter.fill(1);
  for (let c = 0; c < n * n; c++) k.flags[c + 2 * Math.floor(c / n) + w + 1] = 2;
  for (const c of walls) {
    k.enter[c] = Number.POSITIVE_INFINITY;
    k.flags[c + 2 * Math.floor(c / n) + w + 1] = 1;
  }
  return k;
}

test('flow distances are octile on open ground and next steps downhill', () => {
  const n = 9;
  const k = field(n);
  k.reset();
  k.source(0);
  k.spread();
  for (let z = 0; z < n; z++)
    for (let x = 0; x < n; x++) {
      const lo = Math.min(x, z);
      const hi = Math.max(x, z);
      expect(k.dist[z * n + x]).toBeCloseTo(Math.SQRT2 * lo + (hi - lo), 4);
      if (x + z > 0) expect(k.dist[k.next[z * n + x]]).toBeLessThan(k.dist[z * n + x]);
    }
  expect(k.next[0]).toBe(-1);
  k.free();
});

test('a wall with one gap routes the field through the gap; walled-in cells stay unreachable', () => {
  const n = 7;
  // column x = 3 walled except z = 6
  const walls = [0, 1, 2, 3, 4, 5].map((z) => z * n + 3);
  const k = field(n, walls);
  k.reset();
  k.source(0);
  k.spread();
  let c = n * 0 + 6;
  const path = [c];
  while (k.next[c] >= 0) {
    c = k.next[c];
    path.push(c);
  }
  expect(path.at(-1)).toBe(0);
  expect(path).toContain(6 * n + 3);
  expect(k.dist[3]).toBe(Number.POSITIVE_INFINITY);
  k.free();
});

test('wide paths fell a corridor through a tree belt between the spawn side and the camp', () => {
  const n = 40;
  const block = new Uint8Array(n * n);
  // a 6-deep tree belt across the map's middle
  for (let z = 17; z < 23; z++) for (let x = 0; x < n; x++) block[z * n + x] = 1;
  const wide = new Uint8Array(n * n);
  const felled = widePaths(n, block, wide, {
    camp: 32 * n + 20,
    half: n / 2,
    band: [1, 6, 4],
    treeCost: 4,
    pocket: 40,
  });
  expect(felled.length).toBeGreaterThan(0);
  for (const c of felled) expect(block[c]).toBe(0);
  // the spawn side's ground is joined to the camp's
  expect(wide[3 * n + 20]).toBe(1);
  expect(wide[32 * n + 20]).toBe(1);
});

test.each([
  [0, 0.042, 4],
  [3, 0.15, 1],
  [-9, 1.7, 3],
])('map noise equals fbm3 bit for bit (y %f, frequency %f, %i octaves)', (y, freq, octaves) => {
  const n = 96;
  const [ox, oz] = [311.7, -52.9];
  const grid = fbmGrid(n, ox, oz, y, freq, octaves);
  const want = grid.map((_, c) => {
    const x = (c % n) - n / 2 + 0.5;
    const z = Math.floor(c / n) - n / 2 + 0.5;
    return fbm3((x + ox) * freq, y, (z + oz) * freq, octaves);
  });
  expect(grid).toEqual(want);
});
