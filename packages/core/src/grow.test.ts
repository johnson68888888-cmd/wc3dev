// Growing stores: capacities double from any start, resized copies keep type and contents.
import { expect, test } from 'vitest';
import { grownCapacity, resized } from './grow.ts';

test('grownCapacity doubles and leaves 0', () => {
  expect(grownCapacity(0)).toBeGreaterThan(0);
  expect(grownCapacity(64)).toBe(128);
});

test('resized keeps the array type and the old entries', () => {
  const a = resized(Int16Array.of(-3, 7), 5);
  expect(a).toBeInstanceOf(Int16Array);
  expect([...a]).toEqual([-3, 7, 0, 0, 0]);
});
