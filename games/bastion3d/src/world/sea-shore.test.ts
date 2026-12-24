// The sea shore noise is computed once per line along the shore, not per cell (that noise comes from the kernel's
// fbmGrid); the generated map stays identical.
import { expect, test, vi } from 'vitest';

const calls = vi.hoisted(() => ({ shore: 0, all: 0 }));
vi.mock('@wc3dev/core', async (orig) => {
  const core = await orig<typeof import('@wc3dev/core')>();
  return {
    ...core,
    fbm3: (x: number, y: number, z: number, oct: number): number => {
      calls.all++;
      if (y === 5 && z === 0) calls.shore++;
      return core.fbm3(x, y, z, oct);
    },
  };
});

import { DEFAULT_MAP, MAP_SIZES, type MapSize } from '../data/map.ts';
import { gBlock, gHeight, gLevel, N } from './grid.ts';
import { genMap } from './map-gen.ts';

const fnv = (a: ArrayBufferView): number => {
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let h = 0x811c9dc5;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193);
  return h >>> 0;
};

const SEEDS = [1, 7, 42];
const SIZES = Object.keys(MAP_SIZES) as MapSize[];
/**
 * gBlock / gLevel / gHeight checksums of sea highland maps, including the forest and field boss clearings on large
 * maps.
 */
const SUMS: Record<string, [number, number, number]> = {
  '1-small': [1465899801, 394781600, 3588727090],
  '1-medium': [4210926658, 1733936342, 1559801245],
  '1-large': [2663288413, 1762863171, 3712555542],
  '7-small': [2150283615, 148031302, 291087641],
  '7-medium': [1810808749, 3884161781, 3877320206],
  '7-large': [1842869526, 1838477844, 3859761789],
  '42-small': [2174268726, 1805752333, 1941079370],
  '42-medium': [1343607320, 4011877496, 2131586157],
  '42-large': [2053375870, 1859017247, 1644279406],
};

test.each(SEEDS.flatMap((seed) => SIZES.map((size) => [seed, size] as const)))(
  'sea map seed %i %s: shore noise per line, layout unchanged',
  (seed, size) => {
    calls.shore = 0;
    calls.all = 0;
    genMap({ ...DEFAULT_MAP, seed, size, water: 'sea', relief: 'highland' });
    const sums = [fnv(gBlock), fnv(gLevel), fnv(gHeight)];
    expect(N).toBe(MAP_SIZES[size]);
    expect(calls.shore).toBeGreaterThanOrEqual(N); // the table itself: the counter is in place
    expect(calls.shore).toBeLessThanOrEqual(2 * N);
    expect(calls.all, 'noise per cell belongs in fbmGrid').toBe(calls.shore);
    const pinned = SUMS[`${seed}-${size}`];
    if (pinned) expect(sums).toEqual(pinned);
  },
);
