// Scalar square neighbourhoods as a reference for the packed Wasm passes.
import { expect, test } from 'vitest';
import { terraces } from './index.ts';

const filters = { close: 2, open: 3, inset: 4, topOpen: 2, minArea: 0, passes: 0 };

function box(a: Uint8Array, n: number, r: number, expand: boolean): Uint8Array {
  return a.map((_, i) => {
    const x = i % n;
    const y = Math.floor(i / n);
    for (let z = Math.max(0, y - r); z <= Math.min(n - 1, y + r); z++)
      for (let u = Math.max(0, x - r); u <= Math.min(n - 1, x + r); u++)
        if (Boolean(a[z * n + u]) === expand) return Number(expand);
    return Number(!expand);
  });
}

function vote(a: Uint8Array, n: number, i: number): number {
  const x = i % n;
  const y = Math.floor(i / n);
  const count = [0, 0, 0];
  for (let z = Math.max(0, y - 1); z <= Math.min(n - 1, y + 1); z++)
    for (let u = Math.max(0, x - 1); u <= Math.min(n - 1, x + 1); u++) count[a[z * n + u]]++;
  const best = Math.max(...count);
  return count[a[i]] === best ? a[i] : count.indexOf(best);
}

function scalar(n: number, a: Uint8Array, forbid: Uint8Array): Uint8Array {
  const { close, open, inset, topOpen } = filters;
  const wide = box(a, n, close, true).map((v, i) => (forbid[i] ? 0 : v));
  const raised = box(box(box(wide, n, close, false), n, open, false), n, open, true);
  const high = box(raised, n, inset, false).map((v, i) => (a[i] === 2 ? v : 0));
  const top = box(box(high, n, topOpen, false), n, topOpen, true);
  const both = raised.map((v, i) => (forbid[i] ? 0 : top[i] ? 2 : v));
  return both.map((_, i) => (forbid[i] ? 0 : vote(both, n, i)));
}

test.each([1, 11, 63, 64, 65, 129])('three levels across the clipped edges of a %i-wide grid', (n) => {
  const a = Uint8Array.from({ length: n * n }, (_, i) => Math.floor((i % n) / 27 + Math.floor(i / n) / 41 + 2) % 3);
  const forbid = a.map((_, i) => Number(i % n === 2 || i % 517 === 12));
  const wanted = scalar(n, a, forbid);
  terraces(n, a, forbid, filters);
  expect(a).toEqual(wanted);
});

test('small islands are removed, a large neighbour stays and invalid regions never reach Wasm', () => {
  const n = 33;
  const a = Uint8Array.from({ length: n * n }, (_, i) => Number((i % n >= 3 && i % n <= 5 && i < 3 * n) || i % n > 16));
  const zeros = new Uint8Array(n * n);
  terraces(n, a, zeros, { ...filters, open: 0, close: 0, minArea: 10, passes: 2 });
  expect(a.every((v, i) => v === Number(i % n > 16))).toBe(true);
  expect(() => terraces(n, a.subarray(1), zeros, filters)).toThrow(RangeError);
  expect(() => terraces(n, a, zeros, { ...filters, inset: 64 })).toThrow(RangeError);
  expect(() => terraces(n, a, zeros, { ...filters, open: -1 })).toThrow(RangeError);
});
