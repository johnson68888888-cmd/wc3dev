// A seeded road shows through open terrain only. Preview colours match the biome's legend.
import { afterEach, expect, test, vi } from 'vitest';
import { DEFAULT_MAP, MAP_SIZES } from '../data/map.ts';
import { mapInk } from '../data/map-ink.ts';
import { CELL } from './grid.ts';
import { terrainImage } from './terrain-image.ts';

afterEach(() => vi.unstubAllGlobals());

test('preview roads respect the chosen spawn and never paint over forest, water or cliffs', () => {
  vi.stubGlobal(
    'ImageData',
    class {
      data: Uint8ClampedArray;
      constructor(w: number, h: number) {
        this.data = new Uint8ClampedArray(w * h * 4);
      }
    },
  );
  const n = MAP_SIZES.small;
  const block = new Uint8Array(n * n);
  const level = new Uint8Array(block.length);
  const ink = mapInk(DEFAULT_MAP.biome);
  const draw = (map = DEFAULT_MAP) => terrainImage(block, level, n, map, n / 2, n / 2).data;
  const image = draw();
  const offset = image.findIndex((v, i) => i % 4 === 0 && v === ink.road[0]);
  expect(offset).toBeGreaterThanOrEqual(0);
  const colour = (map = DEFAULT_MAP) => [...draw(map).slice(offset, offset + 3)];
  expect(colour()).toEqual(ink.road);
  expect(colour({ ...DEFAULT_MAP, spawn: 'pick' })).toEqual(ink.open);
  for (const k of ['water', 'cliff', 'tree'] as const) {
    block[offset / 4] = CELL[k];
    expect(colour()).toEqual(ink[k]);
    expect(colour({ ...DEFAULT_MAP, biome: 'snow' })).toEqual(mapInk('snow')[k]);
  }
});
