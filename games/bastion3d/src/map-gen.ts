// Lays out a new map from its spec: grid, sea, camp spawn, cliff levels, water, cliffs, ramps, corner heights, forest,
// trails and wide passages. No three / DOM.
import { lerp, rng, TAU } from '@wc3dev/core';
import { type MapSpec, SPAWN_ZONE } from './data/map.ts';
import { genForests, openPockets } from './forest-gen.ts';
import { allocGrid, CAMP, HALF, LAYOUT, MAP } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { genRamps } from './ramps.ts';
import { genCliffs, genLevels, lowerStranded } from './relief.ts';
import { genWater, inland, seaPlan } from './waters.ts';
import { openWidePaths } from './wide-paths.ts';

/** Plateaus left without a ramp sink a level, then ramps are cut again, at most this many times. */
const STRANDED_PASSES = 3;
const CAMP_TRIES = 36;

/** Picks the camp / command-centre spawn position for MAP.spawn (whole-integer world coords, clear of edges & sea). */
function planCamp(): void {
  CAMP.x = 0;
  CAMP.z = 0;
  if (MAP.spawn === 'center') return;
  const lim = Math.max(0, HALF - SPAWN_ZONE.edgeMargin);
  if (lim < 4) return;
  const edge = MAP.spawn === 'edge';
  const r = rng(MAP.seed * 13 + (edge ? 97 : 41));
  for (let k = 0; k < CAMP_TRIES; k++) {
    const a = r() * TAU;
    const u = edge
      ? lerp(SPAWN_ZONE.edgeMin, SPAWN_ZONE.edgeMax, r())
      : lerp(SPAWN_ZONE.randomMin, SPAWN_ZONE.randomMax, r());
    let dx = Math.cos(a);
    let dz = Math.sin(a);
    if (edge) {
      const m = Math.max(Math.abs(dx), Math.abs(dz)) || 1;
      dx /= m;
      dz /= m;
    }
    const x = Math.round(dx * lim * u);
    const z = Math.round(dz * lim * u);
    if (inland(x, z) < SPAWN_ZONE.seaMargin) continue;
    CAMP.x = x;
    CAMP.z = z;
    return;
  }
}

/** Replaces the map on the grid with a fresh layout of `m` (same spec, same layout). */
export function genMap(m: MapSpec): void {
  allocGrid(m);
  seaPlan();
  planCamp();
  genLevels();
  genWater();
  genCliffs();
  let keep = genRamps();
  for (let k = 0; k < STRANDED_PASSES && lowerStranded(); k++) {
    genCliffs();
    keep = genRamps();
  }
  cornerHeights();
  genForests(keep);
  openPockets();
  openWidePaths();
  LAYOUT.mapVer++;
}
