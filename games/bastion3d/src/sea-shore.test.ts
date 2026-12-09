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
  '1-small': [1870074067, 2042645616, 1490660041],
  '1-medium': [857770582, 516674472, 3901697910],
  '1-large': [2736306006, 4011695617, 2032788482],
  '7-small': [549429758, 1851511963, 3518223165],
  '7-medium': [2821502527, 3927931683, 1230011845],
  '7-large': [3687225922, 2253371206, 812604925],
  '42-small': [957286378, 3657165002, 511726006],
  '42-medium': [79885041, 2311299424, 2871421670],
  '42-large': [2160235780, 3254372021, 3700055218],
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
