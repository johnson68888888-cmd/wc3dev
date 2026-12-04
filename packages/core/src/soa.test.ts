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
