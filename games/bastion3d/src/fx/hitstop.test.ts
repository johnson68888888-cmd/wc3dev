// Impact holds consume wall time only once and leave the first partial frame to the game.
import { afterEach, expect, test } from 'vitest';
import { TIME_BREAK } from '../data/father.ts';
import { freezeFrame, hitstopReset, hitstopScale, hitstopTrigger } from './hitstop.ts';

afterEach(hitstopReset);
test('a time break wins over lesser pulses and overlapping holds do not accumulate', () => {
  const t = TIME_BREAK.hold;
  hitstopTrigger(t / 2);
  freezeFrame(t);
  freezeFrame(t / 2);
  expect(hitstopScale(t * 0.6)).toBe(0);
  expect(hitstopScale(t * 0.8)).toBeCloseTo(0.5);
  expect(hitstopScale(1 / 60)).toBe(1);
});
test('a new match clears a freeze and a normal slow pulse', () => {
  hitstopTrigger(0.1);
  expect(hitstopScale(0.05)).toBeCloseTo(0.18);
  freezeFrame(TIME_BREAK.impact);
  hitstopReset();
  expect(hitstopScale(1 / 60)).toBe(1);
});
