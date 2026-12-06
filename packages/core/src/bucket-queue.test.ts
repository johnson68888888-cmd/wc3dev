// Bucket queue: pops by whole-number key, widens for far keys, grows past capacity, clears.
import { expect, test } from 'vitest';
import { createBucketQueue } from './bucket-queue.ts';
import { rng } from './math.ts';

test('pops in floor(key) order as Dijkstra pushes, through widening and growth', () => {
  const q = createBucketQueue(2, 4);
  const r = rng(5);
  const popped: number[] = [];
  const keys: number[] = [];
  q.push(0.5, 0);
  keys.push(0.5);
  while (q.size) {
    const v = q.pop();
    expect(q.topKey).toBe(Math.fround(keys[v]));
    popped.push(Math.floor(q.topKey));
    // each pop pushes a few keys at least 1 ahead, some far past the ring
    for (let i = 0; i < 2 && keys.length < 300; i++) {
      const k = q.topKey + 1 + (r() < 0.1 ? r() * 200 : r() * 3);
      q.push(k, keys.length);
      keys.push(k);
    }
  }
  expect(popped).toHaveLength(300);
  expect(popped).toEqual([...popped].sort((a, b) => a - b));
});

test('clear empties the queue; a new run may start at any key', () => {
  const q = createBucketQueue();
  q.push(40, 1);
  q.push(41.5, 2);
  q.clear();
  expect(q.size).toBe(0);
  q.push(3.25, 7);
  expect(q.pop()).toBe(7);
  expect(q.topKey).toBe(3.25);
});

test('a queue created empty grows', () => {
  const q = createBucketQueue(0);
  for (const k of [1, 5, 3]) q.push(k, k * 10);
  expect([q.pop(), q.pop(), q.pop()]).toEqual([10, 30, 50]);
});
