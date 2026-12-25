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
  '1-small': [2337586286, 1350374116, 3567249362],
  '1-medium': [3491325322, 4202900765, 3911086569],
  '1-large': [3387890365, 2275411043, 3790099841],
  '7-small': [2753319366, 2225234666, 3994233206],
  '7-medium': [3746943799, 2315106955, 583937713],
  '7-large': [704699590, 821477587, 2199643533],
  '42-small': [1526981944, 1486180554, 2012633074],
  '42-medium': [1782522891, 2459959702, 4100511846],
  '42-large': [1189076241, 2298661386, 446099050],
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
