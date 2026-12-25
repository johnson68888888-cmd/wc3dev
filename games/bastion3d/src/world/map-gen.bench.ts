// genMap cost per map size (it runs at every map pick and in the lobby preview worker). Prints a
// checksum of the layout (gBlock, gLevel, gHeight, trees): compare it before and after an optimisation.
// Run: npm run bench -- map-gen.bench.
import { expect, test } from 'vitest';
import { DEFAULT_MAP, MAP_SIZES, type MapSize } from '../data/map.ts';
import { gBlock, gHeight, gLevel, trees } from './grid.ts';
import { genMap } from './map-gen.ts';

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

/** FNV-1a over the grids' bytes and every tree's fields. */
function checksum(): number {
  let h = 2166136261;
  const mix = (v: number): void => {
    h = Math.imul(h ^ v, 16777619) >>> 0;
  };
  const mixF = (v: number): void => {
    f32[0] = v;
    mix(u32[0]);
  };
  for (let i = 0; i < gBlock.length; i++) mix(gBlock[i] | (gLevel[i] << 8));
  for (let i = 0; i < gHeight.length; i++) mixF(gHeight[i]);
  for (const t of trees) {
    mix(t.c);
    mix(+t.dead);
    mixF(t.x);
    mixF(t.z);
    mixF(t.s);
    mixF(t.rot);
  }
  return h;
}

const RUNS = 7;

for (const size of Object.keys(MAP_SIZES) as MapSize[]) {
  test(`genMap ${size}`, () => {
    const spec = { ...DEFAULT_MAP, size, water: 'lakes', relief: 'highland' } as const;
    genMap(spec);
    const got = { trees: trees.length, sum: checksum() };
    console.log(`genMap ${size} checksum ${JSON.stringify(got)}`);
    const times: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      const t0 = performance.now();
      genMap(spec);
      times.push(performance.now() - t0);
    }
    times.sort((a, b) => a - b);
    console.log(`genMap ${size}: median ${times[RUNS >> 1].toFixed(1)} ms of ${RUNS}`);
    expect(checksum()).toBe(got.sum);
  }, 120_000);
}
