// The layout of generated sea maps is pinned by checksum; sea-shore.test.ts counts the noise they ask for.
import { expect, test } from 'vitest';
import { DEFAULT_MAP, MAP_SIZES, type MapSize } from '../data/map.ts';
import { gBlock, gHeight, gLevel, N } from './grid.ts';
import { genMap } from './map-gen.ts';

const fnv = (a: ArrayBufferView): number => {
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let h = 0x811c9dc5;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193);
  return h >>> 0;
};

/**
 * gBlock / gLevel / gHeight checksums of sea highland maps, including the forest and field boss clearings on large
 * maps.
 */
const SUMS: Record<string, [number, number, number]> = {
  '1-small': [2344230545, 1350374116, 3567249362],
  '1-medium': [680112499, 4202900765, 3911086569],
  '1-large': [4141242356, 2275411043, 3790099841],
  '7-small': [2629682739, 2225234666, 3994233206],
  '7-medium': [765674376, 2315106955, 583937713],
  '7-large': [2313535335, 821477587, 2199643533],
  '42-small': [1205785249, 1486180554, 2012633074],
  '42-medium': [1030555392, 2459959702, 4100511846],
  '42-large': [805328202, 2298661386, 446099050],
};

test.each(Object.entries(SUMS))('sea map %s: layout unchanged', (name, pinned) => {
  const [seed, size] = name.split('-') as [string, MapSize];
  genMap({ ...DEFAULT_MAP, seed: Number(seed), size, water: 'sea', relief: 'highland' });
  expect(N).toBe(MAP_SIZES[size]);
  expect([fnv(gBlock), fnv(gLevel), fnv(gHeight)]).toEqual(pinned);
});
