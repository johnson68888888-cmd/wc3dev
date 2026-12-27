// Tests: grid hash equals brute force via each and gather (examples plus seeded property tests: clamping, limit, NaN,
// nesting).
import { expect, it } from 'vitest';
import { rng } from './math.ts';
import { createGridHash, type GridHash, NearRuns } from './spatial-hash.ts';

function neighbours(runs: NearRuns, g: GridHash, x: number, z: number, r: number): number[] {
  runs.begin(g.o, x, z, r);
  const got: number[] = [];
  while (runs.next(g))
    for (let q = runs.from; q < runs.end; q++)
      if ((g.sx[q] - x) ** 2 + (g.sz[q] - z) ** 2 <= runs.bound2) got.push(g.list[q]);
  return got.sort();
}

it('visits every neighbour once, including touching cells, clamped edges and partial runs', () => {
  const rand = rng(15);
  const g = createGridHash({ cell: 1.5, minX: -12, minZ: -6, cols: 16, rows: 8 });
  const samples = (): number[] => Array.from({ length: 80 }, () => rand() * 44 - 22);
  const a = samples();
  const b = samples();
  g.build(a.length, a, b);
  for (const radius of [1, 2, 3, 4, 5, 16]) {
    const runs = new NearRuns(radius);
    for (let k = 0; k < a.length; k++) {
      const x = a[k];
      const z = b[k];
      const r = (k % 2 ? rand() : 0.9999) * g.o.cell * radius;
      expect(neighbours(runs, g, x, z, r)).toEqual([...g.hits.subarray(0, g.gather(x, z, r))].sort());
    }
    expect(() => runs.begin(g.o, 0, 0, g.o.cell * radius)).toThrow(RangeError);
  }
});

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

it('keeps cell order on a sparse grid, across stretches without points', () => {
  const g = createGridHash({ cell: 1, minX: 0, minZ: 0, cols: 37, rows: 29 });
  const xs = [36.5, 0.5, 20.5, 20.6, 3.5];
  const zs = [28.5, 0.5, 14.5, 14.5, 14.5];
  for (const n of [5, 2, 0]) {
    g.build(n, xs, zs);
    const cells = Array.from({ length: n }, (_, i) => Math.floor(xs[i]) + Math.floor(zs[i]) * 37);
    for (let c = 0; c <= 37 * 29; c++) expect(g.start[c]).toBe(cells.filter((k) => k < c).length);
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

const CASES = 200;
const O = { cell: 3, minX: -20, minZ: -10, cols: 14, rows: 9 };
const asc = (a: number, b: number): number => a - b;

interface Points {
  n: number;
  xs: Float64Array;
  zs: Float64Array;
}

/** Points spread over ~2x the grid, so many fall outside and are clamped to border cells. */
function randomSet(r: () => number, nanChance: number): Points {
  const n = Math.floor(r() * 80);
  const xs = new Float64Array(n);
  const zs = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = r() * 100 - 50;
    zs[i] = r() * 70 - 35;
    if (r() < nanChance) (r() < 0.5 ? xs : zs)[i] = Number.NaN;
  }
  return { n, xs, zs };
}

const brute = (s: Points, x: number, z: number, r: number, limit: number): number[] => {
  const out: number[] = [];
  for (let i = 0; i < s.n; i++) {
    const dx = s.xs[i] - x;
    const dz = s.zs[i] - z;
    if (dx * dx + dz * dz <= r * r && i < limit) out.push(i);
  }
  return out;
};

const gathered = (g: GridHash, n: number): number[] => [...g.hits.subarray(0, n)].sort(asc);

function randomQuery(r: () => number, n: number): [number, number, number, number] {
  const rad = r() < 0.15 ? 150 : r() * 25;
  const limit = r() < 0.5 ? Number.POSITIVE_INFINITY : Math.floor(r() * (n + 1));
  return [r() * 120 - 60, r() * 90 - 45, rad, limit];
}

it('each and gather equal a brute-force filter (outside points, huge r, limit)', () => {
  const r = rng(111);
  for (let c = 0; c < CASES; c++) {
    const s = randomSet(r, 0);
    const g = createGridHash(O);
    g.build(s.n, s.xs, s.zs);
    for (let q = 0; q < 6; q++) {
      const [x, z, rad, limit] = randomQuery(r, s.n);
      const want = brute(s, x, z, rad, limit);
      const got: number[] = [];
      g.each(
        x,
        z,
        rad,
        (i, d2) => {
          got.push(i);
          expect(d2).toBe((s.xs[i] - x) ** 2 + (s.zs[i] - z) ** 2);
        },
        limit,
      );
      expect(got.sort(asc), `case ${c} q ${q}`).toEqual(want);
      const k = g.gather(x, z, rad, limit);
      expect(gathered(g, k), `case ${c} q ${q}`).toEqual(want);
    }
  }
});

it('a rebuilt hash forgets its previous points', () => {
  const r = rng(7);
  const g = createGridHash(O);
  for (let c = 0; c < CASES; c++) {
    const s = randomSet(r, 0);
    g.build(s.n, s.xs, s.zs);
    const [x, z, rad] = randomQuery(r, s.n);
    expect(gathered(g, g.gather(x, z, rad))).toEqual(brute(s, x, z, rad, Number.POSITIVE_INFINITY));
  }
});

it('NaN positions never hide or corrupt the finite points', () => {
  const r = rng(42);
  for (let c = 0; c < CASES; c++) {
    const s = randomSet(r, 0.15);
    const g = createGridHash(O);
    g.build(s.n, s.xs, s.zs);
    const [x, z, rad, limit] = randomQuery(r, s.n);
    const finite = (i: number): boolean => Number.isFinite(s.xs[i]) && Number.isFinite(s.zs[i]);
    const want = brute(s, x, z, rad, limit);
    const got = gathered(g, g.gather(x, z, rad, limit)).filter(finite);
    expect(got, `case ${c}`).toEqual(want);
    const each: number[] = [];
    g.each(x, z, rad, (i) => each.push(i), limit);
    expect(each.filter(finite).sort(asc), `case ${c}`).toEqual(want);
    for (const i of gathered(g, g.gather(x, z, rad, limit))) expect(i).toBeLessThan(s.n);
  }
});

it('nested each and gather inside a visitor give each level its own full result', () => {
  const r = rng(5);
  for (let c = 0; c < CASES; c++) {
    const s = randomSet(r, 0);
    const g = createGridHash(O);
    g.build(s.n, s.xs, s.zs);
    const outer = randomQuery(r, s.n);
    const inner = randomQuery(r, s.n);
    const wantOuter = brute(s, outer[0], outer[1], outer[2], outer[3]);
    const wantInner = brute(s, inner[0], inner[1], inner[2], inner[3]);
    const seen: number[] = [];
    g.each(
      outer[0],
      outer[1],
      outer[2],
      (i) => {
        seen.push(i);
        const nested: number[] = [];
        g.each(inner[0], inner[1], inner[2], (j) => nested.push(j), inner[3]);
        expect(nested.sort(asc)).toEqual(wantInner);
        expect(gathered(g, g.gather(inner[0], inner[1], inner[2], inner[3]))).toEqual(wantInner);
      },
      outer[3],
    );
    expect(seen.sort(asc), `case ${c}`).toEqual(wantOuter);
  }
});
