// The telegraph lands on contact, the second impact starts at the edge and staggered debris always settles.
import { expect, test } from 'vitest';
import { BOSS_DEF, BOSS_PHASE, ZOMBIE } from '../data/zombies.ts';
import { descent, echoStart, upheaval } from './strike-timing.ts';

test('the solar shard accelerates through the last part of the priest swing', () => {
  const hit = ZOMBIE.hitAt;
  expect(descent(hit - 0.4)).toBe(1);
  expect(descent(hit - 0.19)).toBeGreaterThan(0.85);
  expect(descent(hit - 0.03)).toBeGreaterThan(0);
  expect(descent(hit)).toBe(0);
  expect(descent(hit + 0.03)).toBe(0);
});

test('the delayed fault starts outside the original impact and collapses before reuse', () => {
  expect(echoStart * BOSS_PHASE.echoR).toBeCloseTo(BOSS_DEF.impactR, 6);
  expect(upheaval(0.08, 1, 1)).toBe(0);
  expect(upheaval(0.08, 0.25, 1)).toBeGreaterThan(0);
  expect(upheaval(0.65, 0.7, 1)).toBeGreaterThan(upheaval(0.65, 0.7, 0));
  expect(upheaval(1, 1, 1)).toBe(0);
});
