// Min-heap: pops in key order, grows past its capacity, keeps keys as float32.
import { expect, test } from 'vitest';
import { rng } from './math.ts';
import { createMinHeap } from './min-heap.ts';

test('pops values in ascending key order and grows past capacity', () => {
  const h = createMinHeap(2);
  const r = rng(3);
  const keys = Array.from({ length: 200 }, () => Math.round(r() * 1000));
  for (const [i, k] of keys.entries()) h.push(k, i);
  const out: number[] = [];
  while (h.size) {
    const v = h.pop();
    expect(h.topKey).toBe(keys[v]);
    out.push(h.topKey);
  }
  expect(out).toEqual([...keys].sort((a, b) => a - b));
});

test('clear empties the heap; keys are float32', () => {
  const h = createMinHeap();
  h.push(0.1, 7);
  h.clear();
  expect(h.size).toBe(0);
  h.push(0.1, 7);
  expect(h.pop()).toBe(7);
  expect(h.topKey).toBe(Math.fround(0.1));
});

test('a heap created empty grows', () => {
  const h = createMinHeap(0);
  for (const k of [5, 1, 3]) h.push(k, k * 10);
  expect([h.pop(), h.pop(), h.pop()]).toEqual([10, 30, 50]);
});
