// The horde's starting nests (design/horde-buildings.md 4, 6): a hive (主巢) and a few nests, free and full grown,
// out in the far band of the map, each with its sleeping guards. Only when the whole horde faction is on.

import { hypot, rng, TAU } from '@wc3dev/core';
import { hordeFull } from '../ai/horde-state.ts';
import { inHell } from '../boss/hell.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { FATHER } from '../data/father.ts';
import { battleFront, frontPoint } from '../data/fronts.ts';
import { NESTS } from '../data/horde-buildings.ts';
import { ZTYPE } from '../data/zombies.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { builderOf } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { nearestFree } from '../world/flow.ts';
import { frontReserved } from '../world/front-grid.ts';
import { blockedAt, CAMP, cellIdx, cellX, cellZ, HALF, MAP } from '../world/grid.ts';
import { spawnFather } from '../zombies/father.ts';
import { freeCellsInRing } from '../zombies/waves.ts';
import { zSpawn } from '../zombies/zombies.ts';
import { footprint, placeBuilding } from './buildings.ts';
import { buildCheck } from './tech.ts';

function legalNest(x: number, z: number, out: { x: number; z: number }[]): boolean {
  const near = (x: number, z: number) => (o: { x: number; z: number }) => hypot(o.x - x, o.z - z) < NESTS.campGap;
  if (G.camps.some(near(x, z)) || LAYER.sites.some(near(x, z))) return false;
  if (out.some((o) => hypot(o.x - x, o.z - z) < NESTS.spacing)) return false;
  const fp = footprint(BDEF.hive, x, z);
  if (fp.cells.some(frontReserved)) return false;
  if (buildCheck(builderOf('nest'), BDEF.nest, fp, true, true)) return false;
  return true;
}
/** Spots tried for the start nests (fixed per map, like the camps), farthest first. */
function nestSpots(r: () => number): { x: number; z: number }[] {
  const far = HALF - NESTS.edge;
  const cand = freeCellsInRing(far * NESTS.near, far);
  const out: { x: number; z: number }[] = [];
  const front = battleFront(MAP);
  if (front) {
    const [x, z] = frontPoint(MAP, front.hive);
    out.push({ x, z });
  }
  // On a crowded front the last free clearings can be rare. Finish with an exhaustive
  // pass without relaxing landmark spacing or crossing the protected approach.
  const extra = LAYER.fixed ? cand.length : 0;
  for (let k = 0; k < NESTS.tries + extra && out.length < NESTS.start + 1; k++) {
    const c = cand[k < NESTS.tries ? Math.floor(r() * cand.length) : k - NESTS.tries];
    if (c === undefined) break;
    const x = cellX(c);
    const z = cellZ(c);
    if (!legalNest(x, z, out)) continue;
    out.push({ x, z });
  }
  if (front) return out;
  return out.sort((a, b) => hypot(b.x - CAMP.x, b.z - CAMP.z) - hypot(a.x - CAMP.x, a.z - CAMP.z));
}

/** Raises the start nests with their guards; the rot ground around them starts full grown. */
export function placeNests(): void {
  if (!hordeFull()) return;
  const r = rng(MAP.seed * 11 + 5);
  nestSpots(r).forEach((p, k) => {
    const key: BuildingKey = k === 0 ? 'hive' : 'nest';
    const b = placeBuilding(key, p.x, p.z, true);
    b.claim = b.def.terr;
    b.seen = true;
    guards(r, b.x, b.z);
    if (key === 'hive' && !inHell()) {
      const yaw = Math.atan2(CAMP.x - b.x, CAMP.z - b.z);
      const c = nearestFree(cellIdx(b.x + Math.sin(yaw) * FATHER.home, b.z + Math.cos(yaw) * FATHER.home));
      if (c >= 0) spawnFather(cellX(c), cellZ(c));
    }
  });
}

/** The sleeping guards of a nest at (x, z): the horde's own, they join its final assault. */
function guards(r: () => number, x: number, z: number): void {
  const [r0, r1] = NESTS.guardR;
  for (const t of NESTS.guards) {
    const a = r() * TAU;
    const d = r0 + r() * (r1 - r0);
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    if (!blockedAt(px, pz)) zSpawn(ZTYPE[t], px, pz, false);
  }
}
