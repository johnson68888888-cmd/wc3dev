// The sea shore noise is computed once per line along the shore, not per cell (that noise comes from the kernel's
// fbmGrid). sea-layout.test.ts pins the maps themselves.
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
import { N } from './grid.ts';
import { genMap } from './map-gen.ts';

test.each(Object.keys(MAP_SIZES) as MapSize[])('sea map %s: shore noise per line', (size) => {
  calls.shore = 0;
  calls.all = 0;
  genMap({ ...DEFAULT_MAP, seed: 7, size, water: 'sea', relief: 'highland' });
  expect(N).toBe(MAP_SIZES[size]);
  expect(calls.shore).toBeGreaterThanOrEqual(N); // the table itself: the counter is in place
  expect(calls.shore).toBeLessThanOrEqual(2 * N);
  expect(calls.all, 'noise per cell belongs in fbmGrid').toBe(calls.shore);
});
