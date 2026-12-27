// Compare the volley mask to one ray march per body. Distances use the index, obstacles use live positions.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { OverlapKernel } from './index.ts';
import type { SightGrid } from './sight.ts';

const EDGE = 64;
const N = 2048;
const grid = { minX: -EDGE / 2, minZ: -EDGE / 2, cell: 2, cols: EDGE / 2, rows: EDGE / 2 };

function open(s: SightGrid, x: number, z: number, i: number, b: number): boolean {
  const dx = s.x[i] - x;
  const dz = s.z[i] - z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const ix = Math.floor(s.x[i] + EDGE / 2);
  const iz = Math.floor(s.z[i] + EDGE / 2);
  for (let k = 3; k < Math.ceil(2 * d); k++) {
    const u = k / 2 / d;
    const px = Math.floor(x + dx * u + EDGE / 2);
    const pz = Math.floor(z + dz * u + EDGE / 2);
    if (px === ix && pz === iz) continue;
    const value = s.mask[pz * EDGE + px];
    if (value === 1 || value === b) return false;
  }
  return true;
}

function check(
  o: OverlapKernel,
  s: SightGrid,
  x: number,
  z: number,
  range: number,
  b: number,
  slot = -1,
  shift = 0.08,
): void {
  const visible = s.scan(x, z, range, shift, 1.5, 0.5, 1, b, N, slot);
  const n = o.gather(x, z, range);
  const expected: number[] = [];
  const r = Math.max(0, range - 1.65);
  const live = Math.max(0, r - 0.04);
  let winner = -1;
  let distance = Number.POSITIVE_INFINITY;
  for (let k = 0; k < n; k++) {
    const i = o.hits[k];
    if (!open(s, x, z, i, b)) continue;
    expected.push(i);
    const rad = s.radius[i];
    if (rad < 0 || Math.hypot(s.x[i] - x, s.z[i] - z) - rad > live) continue;
    const d = Math.sqrt(o.hitD2[k]) - rad;
    if (d <= r && d < distance) {
      winner = i;
      distance = d;
    }
  }
  const actual: number[] = [];
  for (let k = 0; k < visible; k++) actual.push(o.list[s.hits[k]]);
  expect(actual).toEqual(expected);
  expect(s.nearest(x, z, r, live, 1.65, shift, 1.5, 0.5, 1, b, slot)).toBe(winner);
  s.track();
  const liveIds = expected.filter((i) => s.radius[i] >= 0);
  const nb = s.scan(x, z, range, shift, 1.5, 0.5, 1, b, N, slot, true);
  expect(nb).toBe(liveIds.length);
  expect(Array.from(s.hits.subarray(0, nb), (q) => o.list[q])).toEqual(liveIds);
  const bodies = s.scan(x, z, range, shift, 1.5, 0.5, 1, b, N, slot, true, r);
  const within = liveIds.filter((i) => Math.hypot(o.qx[i] - x, o.qz[i] - z) - s.radius[i] <= r + 1e-7);
  expect(Array.from(s.hits.subarray(0, bodies), (q) => o.list[q])).toEqual(within);
  expect(s.scan(x, z, range, shift, 1.5, 0.5, 1, b, 12, slot, true)).toBe(nb > 12 ? -1 : nb);
  expect(s.nearest(x, z, r, live, 1.65, shift, 1.5, 0.5, 1, b, slot, true)).toBe(winner);
  expect(s.scan(x, z, range, shift, 1.5, 0.5, 1, b, 12, slot)).toBe(visible > 12 ? -1 : visible);
}

test('the broad phase preserves order and every visible point through two masks and displacement', () => {
  const o = new OverlapKernel(grid, N, 1, EDGE);
  const s = o.sight;
  if (!s) throw Error('Expected a sight grid');
  const rand = rng(331);
  for (let i = 0; i < N; i++) {
    s.radius[i] = i % 7 ? (i % 5) * 0.4 : -1;
    s.x[i] = (rand() - 0.5) * 63;
    s.z[i] = (rand() - 0.5) * 63;
  }
  o.build(N, s.x, s.z);
  for (let i = 0; i < N; i++) {
    s.x[i] += rand() * 0.1 - 0.05;
    s.z[i] += rand() * 0.1 - 0.05;
  }
  for (let j = 0; j < s.mask.length; j++) s.mask[j] = rand() < 0.23 ? 1 : rand() < 0.3 ? 2 : 0;
  s.commit();
  for (let k = 0; k < 250; k++) {
    const x = k % 4 === 0 ? k % 31 : rand() * 62 - 31;
    const z = rand() * 62 - 31;
    const r = 2 + rand() * 28;
    const b = 1 + (k % 2);
    check(o, s, x, z, r, b);
    check(o, s, x, z, r, b, k);
    check(o, s, x + 0.03, z - 0.024, r, b, k);
    check(o, s, x + 0.041, z, r, b, k + 2048);
  }
  s.mask.fill(0);
  s.commit();
  check(o, s, 0, 0, 90, 2);
  o.free();
});

test('a reusable shadow cannot conceal targets revealed by a turn, mask edit, high ground or knockback', () => {
  const o = new OverlapKernel(grid, N, 1, EDGE);
  const s = o.sight;
  if (!s) throw Error('Expected a sight grid');
  for (let i = 0; i < N; i++) {
    s.x[i] = 10 + (i % 8);
    s.z[i] = ((i >> 3) % 20) * 0.125 - 1.25;
  }
  o.build(N, s.x, s.z);
  for (let row = 28; row <= 36; row++) s.mask.fill(2, row * EDGE + 34, row * EDGE + 37);
  s.commit();
  const scan = (): number => s.scan(0, 0, 20, 0.32, 1.5, 0.5, 1, 2, N, 7);
  expect(scan()).toBe(0);
  expect(scan()).toBe(0);
  check(o, s, 0, 0, 20, 1, 7);
  check(o, s, 0, 9, 22, 2, 7);
  expect(scan()).toBe(0);
  s.x[0] = 1;
  check(o, s, 0, 0, 20, 2, 7, 10);
  s.x[0] = 10;
  expect(scan()).toBe(0);
  s.mask.fill(0);
  s.commit();
  expect(scan()).toBe(N);
  expect(s.scan(0, 0, 20, 0.1, 1.5, 1e-30, 1, 2, N)).toBe(-1);
  o.free();
});

test('a distant edit can keep both shadows but opening one firing lane immediately reveals its victim', () => {
  const o = new OverlapKernel(grid, N, 1, EDGE);
  const s = o.sight;
  if (!s) throw Error('Expected a sight grid');
  s.x.set([18, -18]);
  s.z.set([15, -15]);
  o.build(2, s.x, s.z);
  s.track();
  const fire = (sign: number, slot: number) => s.nearest(0, sign * 15, 20, 20, 0.5, 0, 1.5, 0.5, 1, 2, slot, true);
  const wall = (sign: number, kind: number) => {
    for (let j = -2; j <= 2; j++) {
      const p = (32 + sign * 15 + j) * EDGE + 32 + sign * 4;
      s.mask.fill(kind, p - 1, p + 2);
    }
    s.commit();
  };
  wall(1, 2);
  wall(-1, 1);
  expect(fire(1, 9000)).toBe(-1);
  expect(fire(-1, 0)).toBe(-1);
  s.mask[0] = 2;
  s.commit();
  expect(fire(1, 9000)).toBe(-1);
  wall(-1, 0);
  expect(fire(-1, 0)).toBe(1);
  expect(fire(1, 9000)).toBe(-1);
  wall(1, 0);
  expect(fire(1, 9000)).toBe(0);
  wall(1, 1);
  expect(fire(1, 9000)).toBe(-1);
  o.free();
});

test('a tracked volley reopens knocked-back tiles across word boundaries and a changing range', () => {
  const o = new OverlapKernel({ ...grid, cols: 31, rows: 31 }, N, 1, EDGE);
  const s = o.sight;
  if (!s) throw Error('Expected a sight grid');
  for (let i = 0; i < N; i++) {
    s.x[i] = 11 + (i % 5);
    s.z[i] = (i >> 3) % 4;
    s.radius[i] = 0.5;
  }
  s.x[N - 1] = 30;
  s.z[N - 1] = 30;
  o.build(N, s.x, s.z);
  for (let z = 0; z < EDGE; z++) s.mask[z * EDGE + 37] = 1;
  s.commit();
  s.track();
  const shot = (range: number): number => s.nearest(0, 0, range, range, 0.5, 45, 1.5, 0.5, 1, 2, 9, true);
  expect(shot(18)).toBe(-1);
  expect(shot(15)).toBe(-1);
  const gather = (range: number): number => s.scan(0, 0, range, 45, 1.5, 0.5, 1, 2, N, 9, true);
  expect(gather(18)).toBe(0);
  s.x[0] = 3;
  s.moved(0);
  expect(shot(18)).toBe(0);
  expect(gather(18)).toBe(1);
  expect(o.list[s.hits[0]]).toBe(0);
  s.radius[0] = -1;
  expect(gather(18)).toBe(0);
  expect(shot(18)).toBe(-1);
  s.x[N - 1] = 2;
  s.z[N - 1] = 0;
  o.qx[N - 1] = 2;
  o.qz[N - 1] = 0;
  s.moved(N - 1);
  expect(gather(18)).toBe(0);
  expect(gather(43)).toBe(1);
  expect(o.list[s.hits[0]]).toBe(N - 1);
  expect(shot(18)).toBe(-1);
  expect(shot(43)).toBe(N - 1);
  s.track();
  expect(shot(43)).toBe(N - 1);
  o.free();
});
