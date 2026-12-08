// Vitest: region labels of non-solid cells (diagonal gaps do not connect, relabel after edits), nearestOpen filter,
// patches (equal to a plain reference labeller on random grids, key read once per cell).

import { rng } from '@wc3dev/core';
import { expect, it } from 'vitest';
import { createGridRegions, labelPatches } from './grid-regions.ts';
import { nearestOpen } from './grid8.ts';

/** '.' free, '#' solid; cell(x, z) = z * n + x. */
function grid(rows: string[]) {
  const n = rows.length;
  const block = Uint8Array.from(rows.join(''), (ch) => (ch === '#' ? 1 : 0));
  return { n, block, solid: (c: number): boolean => block[c] !== 0, cell: (x: number, z: number) => z * n + x };
}

it('labels 4-connected free cells; a diagonal gap between solid corners does not connect', () => {
  const g = grid(['..#..', '..#..', '##...', '.#...', '#....']);
  const r = createGridRegions(g);
  r.update();
  expect(r.id[g.cell(2, 0)]).toBe(-1);
  expect(r.id[g.cell(0, 0)]).toBe(r.id[g.cell(1, 1)]);
  expect(r.id[g.cell(0, 0)]).not.toBe(r.id[g.cell(4, 4)]);
  // (0, 3) is shut in: its diagonal step to (1, 4) passes two solid corners
  expect(r.id[g.cell(0, 3)]).not.toBe(r.id[g.cell(4, 4)]);
  expect(new Set(r.id).size).toBe(4); // three regions and solid
});

it('relabels after an edit and nearestOpen can keep to one region', () => {
  const g = grid(['.#...', '.#...', '.#...', '.#...', '.#...']);
  const r = createGridRegions(g);
  r.update();
  const left = r.id[g.cell(0, 2)];
  expect(r.id[g.cell(2, 2)]).not.toBe(left);
  // ties go row by row; the filter skips the right side of the wall
  expect(nearestOpen(g, g.cell(1, 2), 2)).toBe(g.cell(0, 2));
  expect(nearestOpen(g, g.cell(2, 2), 2, (c) => r.id[c] === left)).toBe(g.cell(0, 2));
  expect(nearestOpen(g, g.cell(4, 2), 2, (c) => r.id[c] === left)).toBe(-1);
  g.block[g.cell(1, 4)] = 0;
  r.update();
  expect(r.id[g.cell(2, 2)]).toBe(r.id[g.cell(0, 2)]);
});

it('labels 4-connected patches of equal keys and counts them, skipping negative keys', () => {
  // 0 0 1
  // 1 0 1
  // 1 -1 0
  const keys = [0, 0, 1, 1, 0, 1, 1, -1, 0];
  const { id, size } = labelPatches(3, (c) => keys[c]);
  expect([...id]).toEqual([0, 0, 1, 2, 0, 1, 2, -1, 3]);
  expect(size).toEqual([3, 2, 2, 1]);
});

/** On-grid 4-neighbours of c by (x, z) arithmetic. */
function neighbours(n: number, c: number): number[] {
  const x = c % n;
  const z = Math.floor(c / n);
  const out: number[] = [];
  for (const [dx, dz] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ]) {
    if (x + dx >= 0 && x + dx < n && z + dz >= 0 && z + dz < n) out.push((z + dz) * n + x + dx);
  }
  return out;
}

/** Straightforward reference: BFS, ids in scan order of each patch's first cell. */
function refLabel(n: number, key: (c: number) => number): { id: number[]; size: number[] } {
  const id: number[] = new Array(n * n).fill(-2);
  const size: number[] = [];
  for (let c0 = 0; c0 < n * n; c0++) {
    if (id[c0] !== -2) continue;
    const k = key(c0);
    if (k < 0) {
      id[c0] = -1;
      continue;
    }
    id[c0] = size.length;
    const queue = [c0];
    for (let h = 0; h < queue.length; h++) {
      for (const o of neighbours(n, queue[h])) {
        if (id[o] !== -2 || key(o) !== k) continue;
        id[o] = size.length;
        queue.push(o);
      }
    }
    size.push(queue.length);
  }
  return { id, size };
}

function randomKeys(n: number, seed: number): Int32Array {
  const rnd = rng(seed);
  const levels = 1 + Math.floor(rnd() * 4);
  const solidShare = rnd() * 0.5;
  return Int32Array.from({ length: n * n }, () => (rnd() < solidShare ? -1 : Math.floor(rnd() * levels)));
}

it('labelPatches and createGridRegions equal a reference labeller on 50 random grids', () => {
  for (let seed = 0; seed < 50; seed++) {
    const n = 1 + (seed % 17) * 3;
    const keys = randomKeys(n, seed);
    const want = refLabel(n, (c) => keys[c]);
    const got = labelPatches(n, (c) => keys[c]);
    expect([...got.id]).toEqual(want.id);
    expect(got.size).toEqual(want.size);
    const free = refLabel(n, (c) => (keys[c] < 0 ? -1 : 0));
    const r = createGridRegions({ n, solid: (c) => keys[c] < 0 });
    r.update();
    expect([...r.id]).toEqual(free.id);
    r.update();
    expect([...r.id]).toEqual(free.id);
  }
});

it('calls key exactly n * n times', () => {
  const n = 40;
  const keys = randomKeys(n, 7);
  let calls = 0;
  labelPatches(n, (c) => {
    calls++;
    return keys[c];
  });
  expect(calls).toBe(n * n);
});

it('256 x 256 timing against the reference labeller (printed, no limit)', () => {
  const n = 256;
  const keys = randomKeys(n, 3);
  const key = (c: number): number => keys[c];
  const time = (f: () => void): number => {
    f();
    const t0 = performance.now();
    for (let i = 0; i < 5; i++) f();
    return (performance.now() - t0) / 5;
  };
  const ms = time(() => labelPatches(n, key));
  const refMs = time(() => refLabel(n, key));
  const r = createGridRegions({ n, solid: (c) => keys[c] < 0 });
  const regionMs = time(() => r.update());
  console.log(
    `labelPatches ${ms.toFixed(2)} ms, reference ${refMs.toFixed(2)} ms, regions.update ${regionMs.toFixed(2)} ms`,
  );
  expect(labelPatches(n, key).size).toEqual(refLabel(n, key).size);
});
