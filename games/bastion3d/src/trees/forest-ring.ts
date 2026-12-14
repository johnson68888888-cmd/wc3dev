// The distant pine ring around a map: positions of the pines outside the playable area (trees.ts draws them).
import { rng, TAU } from '@wc3dev/core';
import { FOREST_CELLS } from '../data/terrain.ts';
import { HALF, MAP } from '../world/grid.ts';
import { inland } from '../world/waters.ts';

export interface TreeAt {
  x: number;
  z: number;
  s: number;
  rot: number;
}

/** Pines outside the playable map. */
export function farRing(): TreeAt[] {
  const r = rng(MAP.seed + 99);
  const out: TreeAt[] = [];
  for (let i = 0; i < FOREST_CELLS.ringTries * HALF; i++) {
    const a = r() * TAU;
    const d = HALF + FOREST_CELLS.ringMin + r() * FOREST_CELLS.ringSpan;
    const x = Math.cos(a) * d * FOREST_CELLS.ringStretch;
    const z = Math.sin(a) * d * FOREST_CELLS.ringStretch;
    if (Math.max(Math.abs(x), Math.abs(z)) < HALF + FOREST_CELLS.ringMargin) continue;
    if (inland(x, z) < FOREST_CELLS.ringShore) continue;
    out.push({ x, z, s: FOREST_CELLS.ringScale + r() * FOREST_CELLS.ringScaleRange, rot: r() * TAU });
  }
  return out;
}
