// Lays out a new map from its spec: grid, cliff levels, water, cliffs, ramps, corner heights, forest, trails and
// wide passages.
// No three / DOM.
import type { MapSpec } from './data/map.ts';
import { genForests, openPockets } from './forest-gen.ts';
import { allocGrid, LAYOUT } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { genRamps } from './ramps.ts';
import { genCliffs, genLevels, lowerStranded } from './relief.ts';
import { genWater, seaPlan } from './waters.ts';
import { openWidePaths } from './wide-paths.ts';

/** Plateaus left without a ramp sink a level, then ramps are cut again, at most this many times. */
const STRANDED_PASSES = 3;

/** Replaces the map on the grid with a fresh layout of `m` (same spec, same layout). */
export function genMap(m: MapSpec): void {
  allocGrid(m);
  seaPlan();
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
