// The scale of a calamity: its own metres and the world's agree at the den, and what it does to a man keeps its reach.
import { afterEach, expect, it } from 'vitest';
import type { CalamityId } from '../data/calamity.ts';
import { NATURES } from '../data/calamity-natures.ts';
import { LENS, manly, ownX, ownZ, setLens, worldX, worldZ } from './lens.ts';

/** Metres they were modelled at, to the top of the head or the wings. */
const MODELLED: Readonly<Record<CalamityId, number>> = {
  M33: 16.7,
  K24: 14.7,
  N01: 16.1,
  N02: 21.1,
  V12: 15.1,
  V13: 21.1,
  R01: 15.1,
};
afterEach(() => setLens(1, 0, 0));

it.each(['N01', 'N02', 'V12', 'V13'] as CalamityId[])('has %s about six metres tall', (id) => {
  expect(Math.abs(MODELLED[id] * NATURES[id].scale - 6)).toBeLessThan(1.3);
});
it.each(['M33', 'K24', 'R01'] as CalamityId[])('has %s about ten metres tall', (id) => {
  expect(MODELLED[id] * NATURES[id].scale).toBeCloseTo(10, 0);
});
it('goes to its own metres and back', () => {
  setLens(0.32, -34, 6);
  expect([ownX(-34), ownZ(6)]).toEqual([-34, 6]);
  expect(ownX(-34 + 3.2)).toBeCloseTo(-24);
  expect([worldX(ownX(5)), worldZ(ownZ(-9))].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([5, -9]);
  expect(manly(3) * LENS.k).toBeGreaterThan(3 * LENS.k * 1.5);
});
