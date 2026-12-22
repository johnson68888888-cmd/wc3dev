// The telegraph lands on contact.
import { expect, test } from 'vitest';
import { ZOMBIE } from '../data/zombies.ts';
import { descent } from './strike-timing.ts';

test('the solar shard accelerates through the last part of the priest swing', () => {
  const hit = ZOMBIE.hitAt;
  expect(descent(hit - 0.4)).toBe(1);
  expect(descent(hit - 0.19)).toBeGreaterThan(0.85);
  expect(descent(hit - 0.03)).toBeGreaterThan(0);
  expect(descent(hit)).toBe(0);
  expect(descent(hit + 0.03)).toBe(0);
});
