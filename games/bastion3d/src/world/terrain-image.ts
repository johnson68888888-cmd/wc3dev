// One pixel per cell for both launch screens and the minimap. Never draw a road across blocked cells.
import { rng, TAU } from '@wc3dev/core';
import type { MapSpec } from '../data/map.ts';
import { LEVEL_LIGHT, mapInk } from '../data/map-ink.ts';
import { ROADS as R } from '../data/terrain.ts';
import { CELL } from './grid.ts';

// Trace the battlefield splat's centre lines without the GPU-only noise on the dirt shoulders.
export function roadMask(n: number, seed: number, cx: number, cz: number): Uint8Array {
  const roads = new Uint8Array(n * n);
  const turn = (rng(seed)() * TAU) / 4 + R.angle;
  for (let k = 0; k < R.n; k++) {
    const a = turn + (k * Math.PI) / 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    for (let step = R.from; step < n * Math.SQRT2; step += 0.5) {
      const bend = Math.sin(step * R.wobbleK + k * 2) * R.wobble;
      for (let offset = -R.width; offset <= R.width; offset += 0.5) {
        const x = Math.floor(cx + dx * step + dz * (bend + offset));
        const z = Math.floor(cz + dz * step - dx * (bend + offset));
        if (x >= 0 && z >= 0 && x < n && z < n) roads[z * n + x] = 1;
      }
    }
  }
  return roads;
}

export function terrainImage(
  block: Uint8Array,
  level: Uint8Array,
  n: number,
  map: MapSpec,
  cx: number,
  cz: number,
): ImageData {
  const img = new ImageData(n, n);
  const ink = mapInk(map.biome);
  const cell: Partial<Record<number, readonly number[]>> = {
    [CELL.tree]: ink.tree,
    [CELL.water]: ink.water,
    [CELL.cliff]: ink.cliff,
  };
  const roads = map.start !== undefined || map.spawn === 'pick' ? null : roadMask(n, map.seed, cx, cz);
  for (let i = 0; i < n * n; i++) {
    const k = i * 4;
    const rgb = cell[block[i]] ?? (roads?.[i] && block[i] === CELL.free ? ink.road : null);
    const lit = 1 + LEVEL_LIGHT * level[i];
    for (let j = 0; j < 3; j++) img.data[k + j] = rgb ? rgb[j] : ink.open[j] * lit;
    img.data[k + 3] = 255;
  }
  return img;
}
