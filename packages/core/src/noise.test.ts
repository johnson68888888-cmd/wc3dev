// Tests: noise keeps its pinned values (generated geometry and textures depend on them) and its range.
import { describe, expect, it } from 'vitest';
import { fbm3, noise3 } from './noise.ts';

// pinned values: changing noise changes every generated tree, rock and texture
const PTS = [
  [0.1, 0.2, 0.3],
  [1.7, -2.3, 5.1],
  [-10.25, 3.5, 0.75],
  [100.1, -50.2, 7.7],
] as const;
const NOISE = [-0.5451428373333331, -0.7332817280000005, 0.3252406250000015, -0.8029516373333524];
const FBM = [-0.2416851803335097, -0.5811755902776572, 0.3305593806088058, -0.3328236204632705];

describe('noise', () => {
  it('noise3 keeps its pinned values', () => {
    for (const [i, [x, y, z]] of PTS.entries()) expect(noise3(x, y, z)).toBeCloseTo(NOISE[i], 12);
  });
  it('fbm3 keeps its pinned values', () => {
    for (const [i, [x, y, z]] of PTS.entries()) expect(fbm3(x, y, z)).toBeCloseTo(FBM[i], 12);
    expect(fbm3(0.3, 0.6, 0.9, 6)).toBeCloseTo(0.3158067398566454, 12);
  });
  it('noise3 stays in [-1, 1]', () => {
    for (let i = 0; i < 2000; i++) {
      const v = noise3(i * 0.37, i * 0.11, i * 0.73);
      expect(Math.abs(v)).toBeLessThanOrEqual(1);
    }
  });
});
