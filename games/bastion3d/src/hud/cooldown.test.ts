// CooldownSweep math: the share left is clamped to 0..1 and hidden at 0.
import { expect, test } from 'vitest';
import { sweepFraction } from './cooldown.tsx';

test('sweep fraction is the share left, clamped to 0..1', () => {
  expect(sweepFraction(5, 10)).toBe(0.5);
  expect(sweepFraction(12, 10)).toBe(1);
  expect(sweepFraction(-3, 10)).toBe(0);
});

test('nothing is shown at 0 left or without a total', () => {
  expect(sweepFraction(0, 10)).toBe(0);
  expect(sweepFraction(5, 0)).toBe(0);
  expect(sweepFraction(Number.NaN, 10)).toBe(0);
});
