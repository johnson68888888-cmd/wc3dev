// Fire crackle level: silent without fire, louder as fire nears, and with more burning cells.
import { beforeEach, expect, test } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { SOUND_SPATIAL } from '../data/view.ts';
import { cellIdx, gFire } from '../world/grid.ts';
import { genMap } from '../world/map-gen.ts';
import { fireLevel } from './fire-sound.ts';

beforeEach(() => genMap(DEFAULT_MAP));

const burn = (x: number, z: number): void => {
  gFire[cellIdx(x, z)] = 5;
};

test('no fire is silent, and so is fire beyond the sound range', () => {
  expect(fireLevel(0, 0)).toBe(0);
  burn(SOUND_SPATIAL.range + 5, 0);
  expect(fireLevel(0, 0)).toBe(0);
});

test('level rises as the fire gets nearer to the look-at point and stays within 0..1', () => {
  let prev = 0;
  for (let d = SOUND_SPATIAL.range - 5; d >= 0; d -= 5) {
    gFire.fill(0);
    burn(d + 0.5, 0.5);
    const l = fireLevel(0.5, 0.5);
    expect(l).toBeGreaterThan(prev);
    expect(l).toBeLessThanOrEqual(1);
    prev = l;
  }
});

test('level is monotonic in the number of burning cells', () => {
  let prev = 0;
  for (let n = 1; n <= 40; n++) {
    burn(10.5 + n, 0.5);
    const l = fireLevel(0.5, 0.5);
    expect(l).toBeGreaterThan(prev);
    expect(l).toBeLessThanOrEqual(1);
    prev = l;
  }
});
