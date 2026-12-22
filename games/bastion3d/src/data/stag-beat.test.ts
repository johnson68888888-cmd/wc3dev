// The stag's casts: warned long enough, filling without a stop up to the strike, and posed from start to end.
import { expect, test } from 'vitest';
import { FURNACE } from './caldera.ts';
import { followBeats } from './cast-beat.ts';
import { bloodCharge, bloodThrob, castPhase, STAG_BLOWS, STAG_END, STAG_POSE, STAG_STRIKE } from './stag-beat.ts';
import { STAG_CASTS } from './thornwood-skills.ts';

test.each([0, 1, 2])('cast %i fills up to its strike and is spent at once', (k) => {
  const { warn } = STAG_CASTS[k];
  expect(STAG_STRIKE[k]).toBeGreaterThanOrEqual(warn);
  for (let t = -warn; t < -0.06; t += 0.05) expect(bloodCharge(k, t + 0.05)).toBeGreaterThan(bloodCharge(k, t));
  expect(bloodThrob(k, 0)).toBeCloseTo(1);
  expect(bloodCharge(k, 0.1)).toBe(0);
  expect(castPhase(k, STAG_STRIKE[k])).toBeCloseTo(FURNACE.contact);
  for (const [at] of STAG_BLOWS[k]) expect(at).toBeLessThan(STAG_END[k]);
});

test('the reared poses only go forward, meet the clip’s blow at the strike and end with it', () => {
  for (const [k, pose] of STAG_POSE.entries()) {
    for (let t = 0.05; t <= STAG_END[k]; t += 0.05)
      expect(followBeats(pose, t)).toBeGreaterThan(followBeats(pose, t - 0.05));
    expect(followBeats(pose, STAG_STRIKE[k])).toBeCloseTo(FURNACE.contact);
    expect(followBeats(pose, STAG_END[k])).toBeCloseTo(1);
  }
});
