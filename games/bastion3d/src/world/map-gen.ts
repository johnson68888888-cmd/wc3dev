// Lays out a new map from its spec: grid, sea, camp spawn, cliff levels, water, cliffs, ramps, corner heights, forest,
// trails, wide passages and the hand-made layer's landmarks. No three / DOM.
import { lerp, rng, TAU } from '@wc3dev/core';
import { labelPatches, someAround } from '@wc3dev/rts/sim';
import { type MapSpec, SPAWN_ZONE } from '../data/map.ts';
import { layerGen } from '../scenario/layer-gen.ts';
import { genForests, openPockets } from '../trees/forest-gen.ts';
import { planDomains } from './domain-plan.ts';
import { clearFront, keepFront, planFront } from './front-grid.ts';
import { allocGrid, CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gLevel, HALF, LAYOUT, MAP, N, NN } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { keepMap } from './map-copy.ts';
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

const openLow = (c: number): boolean =>
  gBlock[c] === CELL.free && gLevel[c] === 0 && !someAround(N, c, (o) => gBlock[o] !== CELL.free || gLevel[o] !== 0);

/** Anchors CAMP on the largest connected lowland patch (needed when MAP.spawn === 'pick' so every plateau links). */
function snapCampToLowland(): void {
  if (MAP.spawn !== 'pick') return;
  const { id, size } = labelPatches(N, (c) => (gBlock[c] === CELL.free && gLevel[c] === 0 ? 0 : -1));
  let bestP = -1;
  for (let p = 0; p < size.length; p++) if (bestP < 0 || size[p] > size[bestP]) bestP = p;
  if (bestP < 0) return;
  const cur = cellIdx(CAMP.x, CAMP.z);
  if (cur >= 0 && id[cur] === bestP && openLow(cur)) return;
  let pick = -1;
  let bestD = 1e9;
  for (let c = 0; c < NN; c++) {
    if (id[c] !== bestP || !openLow(c)) continue;
    const d = Math.hypot(cellX(c), cellZ(c));
    if (d < bestD) {
      bestD = d;
      pick = c;
    }
  }
  if (pick >= 0) {
    CAMP.x = Math.floor(cellX(pick));
    CAMP.z = Math.floor(cellZ(pick));
  }
}

/** Replaces the map on the grid with a fresh layout of `m` (same spec, same layout). */
export function genMap(m: MapSpec): void {
  allocGrid(m);
  seaPlan();
  if (!planFront()) planCamp();
  planDomains();
  genLevels();
  genWater();
  clearFront();
  genCliffs();
  snapCampToLowland();
  let keep = genRamps();
  for (let k = 0; k < STRANDED_PASSES && lowerStranded(); k++) {
    genCliffs();
    snapCampToLowland();
    keep = genRamps();
  }
  keepFront(keep);
  cornerHeights();
  genForests(keep);
  openPockets();
  layerGen();
  openWidePaths();
  LAYOUT.reused = -1;
  LAYOUT.mapVer++;
  keepMap();
}
