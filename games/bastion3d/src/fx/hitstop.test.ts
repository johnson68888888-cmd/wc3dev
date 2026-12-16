// Other heroes and monster hits keep the short slow pulse, without stopping the game clock.
import { afterEach, expect, test } from 'vitest';
import { hitstopReset, hitstopScale, hitstopTrigger } from './hitstop.ts';

afterEach(hitstopReset);
test('overlapping pulses use the longest and give back the remainder of a frame', () => {
  hitstopTrigger(0.1);
  hitstopTrigger(0.04);
  expect(hitstopScale(0.05)).toBeCloseTo(0.18);
  expect(hitstopScale(0.1)).toBeCloseTo(0.59);
  expect(hitstopScale(1 / 60)).toBe(1);
});
test('a new match clears a slow pulse', () => {
  hitstopTrigger(0.1);
  hitstopReset();
  expect(hitstopScale(1 / 60)).toBe(1);
});
