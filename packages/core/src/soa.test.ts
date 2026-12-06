// Tests: SoA store allocates zeroed slots, reuses freed ones, grows keeping data.
import { expect, it } from 'vitest';
import { createSoA } from './soa.ts';

it('alloc / free / reuse / grow', () => {
  const s = createSoA({ x: Float32Array, hp: Int32Array }, 2);
  const a = s.alloc();
  s.cols.x[a] = 1.5;
  const b = s.alloc();
  s.cols.hp[b] = 9;
  const c = s.alloc();
  expect(s.capacity).toBe(4);
  expect(s.cols.x[a]).toBe(1.5);
  expect(s.cols.hp[b]).toBe(9);
  s.free(b);
  expect(s.count).toBe(2);
  const d = s.alloc();
  expect(d).toBe(b);
  expect(s.cols.hp[d]).toBe(0);
  expect(s.end).toBe(3);
  expect([...s.alive.subarray(0, s.end)]).toEqual([1, 1, 1]);
  expect(c).toBe(2);
});

it('save / load restores the slots, and later allocs reuse slots in the original order', () => {
  const s = createSoA({ x: Float32Array }, 2);
  for (let i = 0; i < 5; i++) {
    const k = s.alloc(); // before reading cols: alloc may grow them
    s.cols.x[k] = i + 0.5;
  }
  s.free(3);
  s.free(1);
  const saved = structuredClone(s.save());
  const t = createSoA({ x: Float32Array }, 2);
  t.alloc();
  t.load(saved);
  expect([t.count, t.end, t.capacity]).toEqual([3, 5, 8]);
  expect([...t.cols.x.subarray(0, 5)]).toEqual([0.5, 1.5, 2.5, 3.5, 4.5]);
  expect([...t.alive.subarray(0, 5)]).toEqual([1, 0, 1, 0, 1]);
  expect([t.alloc(), t.alloc(), t.alloc()]).toEqual([s.alloc(), s.alloc(), s.alloc()]);
});

it('a store created empty grows on alloc and on load', () => {
  const s = createSoA({ x: Float32Array }, 0);
  const i = s.alloc(); // cols are replaced when alloc grows the store: read them after
  s.cols.x[i] = 2;
  const t = createSoA({ x: Float32Array }, 0);
  t.load(s.save());
  expect([t.count, t.cols.x[0]]).toEqual([1, 2]);
});
