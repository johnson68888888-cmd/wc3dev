// Hit reactions must not throw the head or interrupt the silhouette of a telegraphed attack.
import { expect, test } from 'vitest';
import { impactWeight, statusPose, ZOMBIE_FLINCH } from '../data/zombie-pose.ts';
import { ZRANK } from '../data/zombies.ts';

test.each([ZRANK.leader, ZRANK.champion, ZRANK.elite, ZRANK.ram])(
  'rank %i holds its stance even on the interpolation frame before contact',
  (rank) => {
    const weight = impactWeight(rank, 0, false);
    expect(impactWeight(rank, -0.32, false)).toBe(weight);
    expect(weight ** 2 * Math.abs(ZOMBIE_FLINCH.lean)).toBeLessThan(0.05);
    expect(impactWeight(rank, 0, true) ** 2).toBeLessThan(weight ** 2 / 2);
    expect(impactWeight(rank, 0.5, true)).toBeGreaterThan(0);
    expect(impactWeight(rank, 1, true)).toBe(0);
    expect(statusPose(rank, true, true)).toBeCloseTo(0.24);
    expect(statusPose(rank, false, true)).toBeCloseTo(-0.24);
  },
);
test('ordinary reactions retain their linear flash without overshoot', () => {
  expect(statusPose(ZRANK.none, false, false)).toBe(0);
  expect(statusPose(ZRANK.bloat, true, true)).toBe(1);
  expect(statusPose(ZRANK.none, false, true)).toBe(-1);
  expect(impactWeight(ZRANK.none, -0.31, false)).toBe(1);
  expect(impactWeight(ZRANK.bloat, 0.25, false)).toBe(0.75);
});
