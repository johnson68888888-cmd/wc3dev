// The citadel's wall goes where his shoulders are and nowhere else, and before his hands come down.
import { expect, it } from 'vitest';
import { emperorClip } from '../data/calamity-emperor.ts';
import { BREAKOUT, lumpOf } from './wall-break.ts';

it('breaks round the gate and leaves the rest of the citadel standing', () => {
  const lumps = new Set<number | undefined>();
  for (let x = -6; x <= 6; x++) for (let y = 2; y < 14; y++) lumps.add(lumpOf(x, y, 16));
  expect(lumps.has(undefined)).toBe(false);
  expect(lumps.size).toBeGreaterThan(20);
  for (const at of [
    [12, 8, 16],
    [0, 19, 16],
    [0, 8, 5],
  ] as const)
    expect(lumpOf(at[0], at[1], at[2])).toBeUndefined();
});
it('bursts after he has hold of the frame and before he strikes the ground', () => {
  const [, , grip, slam] = emperorClip('Birth').hits ?? [];
  expect(BREAKOUT).toBeGreaterThan(grip);
  expect(BREAKOUT).toBeLessThan(slam);
});
