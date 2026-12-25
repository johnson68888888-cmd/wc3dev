// The horde's starting nests (design/horde-buildings.md 4, 6): a hive (主巢) and a few nests, free and full grown,
// out in the far band of the map, each with its sleeping guards. Only when the whole horde faction is on.

import { hypot, rng, TAU } from '@wc3dev/core';
import { safePerimeter } from '../ai/horde-space.ts';
import { hordeFull } from '../ai/horde-state.ts';
import { inHell } from '../boss/hell.ts';
import { HORDE } from '../data/ai.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { DOMAIN_GAP } from '../data/domains.ts';
import { FATHER } from '../data/father.ts';
import { battleFront, frontPoint } from '../data/fronts.ts';
import { NESTS, RAISE } from '../data/horde-buildings.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { ZTYPE } from '../data/zombies.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { builderOf } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { atLarge, nearDomain } from '../world/domain-ground.ts';
import { computeFlow, nearestFree } from '../world/flow.ts';
import { frontReserved } from '../world/front-grid.ts';
import {
  blockedAt,
  CAMP,
  CELL,
  cellIdx,
  cellX,
  cellZ,
  dropTrees,
  gBlock,
  HALF,
  LAYOUT,
  MAP,
  N,
  TREE_FELLS,
} from '../world/grid.ts';
import { spawnFather } from '../zombies/father.ts';
import { freeCellsInRing } from '../zombies/waves.ts';
import { zSpawn } from '../zombies/zombies.ts';
import { footprint, placeBuilding } from './buildings.ts';
import { courtRoom } from './nest-room.ts';
import { buildCheck } from './tech.ts';

/** Far enough from the domains, the camps and landmarks outside them, and the nests chosen before. */
function apart(x: number, z: number, out: { x: number; z: number }[], compact: boolean): boolean {
  const gap = compact ? RAISE.campGap : NESTS.campGap;
  const near = (o: { x: number; z: number }): boolean => hypot(o.x - x, o.z - z) < gap && atLarge(o);
  if (out.some((o) => hypot(o.x - x, o.z - z) < NESTS.spacing)) return false;
  return !nearDomain(x, z, DOMAIN_GAP.hive) && !G.camps.some(near) && !LAYER.sites.some(near);
}
function legalNest(x: number, z: number): boolean {
  const fp = footprint(BDEF.hive, x, z);
  if (fp.cells.some(frontReserved) || !safePerimeter('hive', fp)) return false;
  if (buildCheck(builderOf('nest'), BDEF.nest, fp, true, true)) return false;
  return true;
}
/** The hive wants to be far from the city, with room for its walls and an outer gate. */
function hiveSpot(r: () => number, cand: readonly number[], out: { x: number; z: number }[]): void {
  const worth = (x: number, z: number): number =>
    hypot(x - CAMP.x, z - CAMP.z) / HALF + courtRoom(x, z) * NESTS.roomPull;
  const best = Array.from({ length: cand.length ? NESTS.scouted : 0 }, () => cand[Math.floor(r() * cand.length)])
    .map((c) => ({ x: cellX(c), z: cellZ(c), worth: worth(cellX(c), cellZ(c)) }))
    .sort((p, q) => q.worth - p.worth)
    .find((p) => foundColony(p.x, p.z, out, true));
  if (best) out.push({ x: best.x, z: best.z });
}
/** Spots tried for the start nests (fixed per map, like the camps), the hive's first. */
function nestSpots(r: () => number): { x: number; z: number }[] {
  const far = HALF - NESTS.edge;
  const cand = freeCellsInRing(far * NESTS.near, far);
  const out: { x: number; z: number }[] = [];
  const front = battleFront(MAP);
  if (front) {
    const [x, z] = frontPoint(MAP, front.hive);
    out.push({ x, z });
  } else hiveSpot(r, cand, out);
  // On a crowded front the last free clearings can be rare. Finish with an exhaustive
  // pass without relaxing landmark spacing or crossing the protected approach.
  const extra = cand.length;
  for (let k = 0; k < NESTS.tries + extra && out.length < NESTS.start + 1; k++) {
    const c = cand[k < NESTS.tries ? Math.floor(r() * cand.length) : k - NESTS.tries];
    if (c === undefined) break;
    const x = cellX(c);
    const z = cellZ(c);
    if (!foundColony(x, z, out)) continue;
    out.push({ x, z });
  }
  if (!out.length) compactSpot(cand, out);
  return out;
}

/** Raises the start nests with their guards; the rot ground around them starts full grown. */
export function placeNests(): void {
  if (!hordeFull()) return;
  const r = rng(MAP.seed * 11 + 5);
  const points = nestSpots(r);
  if (points.length) computeFlow();
  points.forEach((p, k) => {
    const key: BuildingKey = k === 0 ? 'hive' : 'nest';
    const b = placeBuilding(key, p.x, p.z, true);
    b.claim = b.def.terr;
    if (!k) Object.assign(wallet(b.f), INDUSTRY.start);
    guards(r, b.x, b.z);
    if (key === 'hive' && !inHell() && (G.diff >= HORDE.fullFrom || G.rules.horde === 'full')) {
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

// Preview the same forest clearing as player founding. Water, heights, landmarks and terrain rules stay intact.
function foundColony(x: number, z: number, out: { x: number; z: number }[], compact = false): boolean {
  if (!apart(x, z, out, compact)) return false;
  const cells: number[] = [];
  const c = cellIdx(x, z);
  const R = BDEF.hive.w / 2 + 1;
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      if ((c % N) + dx < 0 || (c % N) + dx >= N) continue;
      const k = c + dz * N + dx;
      if (gBlock[k] === CELL.tree) {
        cells.push(k);
        gBlock[k] = CELL.free;
      }
    }
  const valid = legalNest(x, z);
  for (const k of cells) gBlock[k] = CELL.tree;
  if (!valid) return false;
  clearNest(c);
  return true;
}
function clearNest(c: number) {
  const cleared = new Set<number>();
  const R = NESTS.clearing;
  for (let dz = -R; dz <= R; dz++)
    for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dz * dz > R * R) continue;
      if ((c % N) + dx < 0 || (c % N) + dx >= N) continue;
      const k = c + dz * N + dx;
      if (gBlock[k] === CELL.tree) {
        cleared.add(k);
        gBlock[k] = CELL.free;
        TREE_FELLS.cells.push(k);
      }
    }
  if (cleared.size) {
    TREE_FELLS.felled += cleared.size;
    LAYOUT.ver++;
    dropTrees(cleared);
  }
}

function compactSpot(cand: readonly number[], out: { x: number; z: number }[]) {
  for (const c of cand) {
    const x = cellX(c);
    const z = cellZ(c);
    if (foundColony(x, z, out, true)) {
      out.push({ x, z });
      return;
    }
  }
}
