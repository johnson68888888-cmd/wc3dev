// The sea shore noise is computed once per line along the shore, not per cell; the generated map stays identical.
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

import { DEFAULT_MAP, MAP_SIZES, type MapSize } from './data/map.ts';
import { gBlock, gHeight, gLevel, N, NN } from './grid.ts';
import { genMap } from './map-gen.ts';

const fnv = (a: ArrayBufferView): number => {
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let h = 0x811c9dc5;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193);
  return h >>> 0;
};

const SEEDS = [1, 7, 42];
const SIZES = Object.keys(MAP_SIZES) as MapSize[];
/** gBlock / gLevel / gHeight checksums of sea highland maps, captured before the per-line shore table. */
const SUMS: Record<string, [number, number, number]> = {
  '1-small': [1151513555, 3736338368, 1126277537],
  '1-medium': [2966419660, 3152492573, 4094891297],
  '1-large': [3273492093, 3665613803, 1414603209],
  '7-small': [3644075993, 3374375123, 239469853],
  '7-medium': [3718116303, 3176373158, 3042848945],
  '7-large': [3229153314, 2753200888, 3776469417],
  '42-small': [2687459916, 2382646648, 69451102],
  '42-medium': [3450117997, 3278601015, 238098133],
  '42-large': [148910403, 4183911818, 3585808686],
};

test.each(SEEDS.flatMap((seed) => SIZES.map((size) => [seed, size] as const)))(
  'sea map seed %i %s: shore noise per line, layout unchanged',
  (seed, size) => {
    calls.shore = 0;
    calls.all = 0;
    genMap({ ...DEFAULT_MAP, seed, size, water: 'sea', relief: 'highland' });
    const sums = [fnv(gBlock), fnv(gLevel), fnv(gHeight)];
    expect(N).toBe(MAP_SIZES[size]);
    expect(calls.shore).toBeLessThanOrEqual(2 * N);
    expect(calls.all - calls.shore).toBeGreaterThanOrEqual(NN);
    const pinned = SUMS[`${seed}-${size}`];
    if (pinned) expect(sums).toEqual(pinned);
  },
);
