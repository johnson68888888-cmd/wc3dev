// The Rust kernels through their TypeScript entry: flow distances and wide-passage felling on small hand-made grids,
// noise over a map against the TypeScript one, crowd overlaps against GridHash gathers.
import { createGridHash, fbm3, rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { createFlowKernel, createOverlapKernel, fbmGrid, widePaths } from './index.ts';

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

const GRID = { cell: 2, minX: -20, minZ: -20, cols: 20, rows: 20 };
const WIDE = 0.8;

/** A crowd denser than any horde, partly off the grid: body 7 asks for nothing, every 9th has no body, 5 is wide. */
function crowdOf(n: number, seed: number) {
  const r = rng(seed);
  const at = () => Float32Array.from({ length: n }, () => r() * 44 - 22);
  const [xs, zs] = [at(), at()];
  // two at the same spot
  xs[1] = xs[0];
  zs[1] = zs[0];
  const rad = Float64Array.from({ length: n }, (_, i) => (i % 9 === 8 ? -1 : 0.3 + r() * 0.5));
  rad[5] = 2.5;
  const g = createGridHash(GRID);
  g.build(n, xs, zs);
  return { g, xs, zs, rad };
}

/** Body i's overlaps by a gather: the other body and the depth. */
function gathered({ g, xs, zs, rad }: ReturnType<typeof crowdOf>, i: number): [number, number][] {
  const out: [number, number][] = [];
  const near = g.gather(xs[i], zs[i], rad[i] + WIDE);
  for (let h = 0; h < near; h++) {
    const j = g.hits[h];
    const both = rad[i] + rad[j];
    const d = Math.sqrt(g.hitD2[h]) + 1e-4;
    if (j !== i && rad[j] >= 0 && g.hitD2[h] < both * both) out.push([j, (both - d) / d]);
  }
  return out;
}

test('overlaps are those of a hash gather, in its order, with the depth of each', () => {
  const n = 1500;
  const k = createOverlapKernel(GRID, n, WIDE);
  for (const seed of [1, 2, 3]) {
    const c = crowdOf(n, seed);
    k.begin();
    k.qx.set(c.xs);
    k.qz.set(c.zs);
    k.rad.set(c.rad);
    k.qx[7] = Number.NaN;
    expect(k.run(c.g, n, n)).toBe(n);
    let found = 0;
    for (let i = 0; i < n; i++) {
      if (c.rad[i] < 0) continue;
      const want = i === 7 ? [] : gathered(c, i);
      const got = [...k.hits.subarray(k.at[i], k.at[i + 1])].map((j, h) => [j, k.depth[k.at[i] + h]]);
      expect(got).toEqual(want);
      found += want.length;
    }
    expect(found).toBeGreaterThan(n);
  }
  k.free();
});

test('a crowd with more overlaps than fit is answered up to the body that no longer does', () => {
  const n = 40;
  const spot = new Float32Array(n).fill(1);
  const g = createGridHash(GRID);
  g.build(n, spot, spot);
  const k = createOverlapKernel(GRID, n, WIDE);
  k.qx.set(spot);
  k.qz.set(spot);
  k.rad.fill(0.5);
  const done = k.run(g, n, n);
  expect(done).toBeGreaterThan(0);
  expect(done).toBeLessThan(n);
  for (let i = 0; i < done; i++) expect(k.at[i]).toBe(i * (n - 1));
  k.free();
});

test('an overlap kernel renews its arrays after the wasm memory has grown', () => {
  const k = createOverlapKernel(GRID, 8, WIDE);
  const old = k.qx;
  const big = createOverlapKernel({ ...GRID, cols: 1500, rows: 1500 }, 8, WIDE);
  expect(old.length).toBe(0);
  k.begin();
  expect(k.qx.length).toBe(8);
  big.free();
  k.free();
});
