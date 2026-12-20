// Neutral camps (data/camps.ts): placed on a new map with their sleeping guards (gear: loot.ts, pickup.ts).
import { hypot, rng } from '@wc3dev/core';
import { CAMPS } from '../data/camps.ts';
import { BASE_SIZE, MAP_SIZES } from '../data/map.ts';
import { LAYER_RULE } from '../data/map-layer.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { G } from '../sim/game-state.ts';
import { CAMP, cellX, cellZ, HALF, MAP } from '../world/grid.ts';
import { fillCamp } from './camp-guards.ts';
import { prepareGuardRoutes } from './guard-flow.ts';
import { freeCellsInRing } from './waves.ts';
import { zEmpower } from './zombie-power.ts';

/**
 * Camps on a map of half-size `half`: CAMPS.count scaled by the ring's area, tapering beyond 384 m to bound guard and
 * minimap load.
 */
export function campCount(half: number): number {
  const ring = (h: number): number => (h - CAMPS.edge) ** 2 - CAMPS.near ** 2;
  const giant = MAP_SIZES.giant / 2;
  const area = half > giant ? ring(giant) * Math.sqrt(half / giant) : ring(half);
  return Math.max(0, Math.round((CAMPS.count * area) / ring(BASE_SIZE / 2)));
}

/** Tier index of a camp centred `d` m from the command centre, the camp band reaching `far` m: tiers split the
 *  band CAMPS.near..far by share, so every map size and base spot has all of them. */
export const campTier = (d: number, far: number): number => {
  const at = (d - CAMPS.near) / Math.max(1, far - CAMPS.near);
  return CAMPS.tiers.findIndex((t) => at <= t.upTo);
};

/** Farthest candidate camp centre from the command centre, m. */
export function campFar(cand: readonly number[]): number {
  let far: number = CAMPS.near;
  for (const c of cand) far = Math.max(far, hypot(cellX(c) - CAMP.x, cellZ(c) - CAMP.z));
  return far;
}

/** Places the camps of a new game (fixed per map, independent of the sim seed and difficulty) into G.camps. */
export function placeCamps(): void {
  const r = rng(MAP.seed * 7 + 3);
  fixedCamps(r);
  const r1 = HALF - CAMPS.edge;
  const cand = freeCellsInRing(CAMPS.near, r1);
  const far = campFar(cand);
  const extra = Math.round(campCount(HALF) * G.rules.campMul * (LAYER.doc?.randomCamps ?? 1));
  const want = G.camps.length + Math.max(0, extra);
  const tries = Math.round(CAMPS.tries * Math.max(1, G.rules.campMul));
  for (let k = 0; k < tries && G.camps.length < want; k++) {
    const c = cand[Math.floor(r() * cand.length)];
    if (c === undefined) break;
    const x = cellX(c);
    const z = cellZ(c);
    const near = (o: { x: number; z: number }): boolean => hypot(o.x - x, o.z - z) < CAMPS.spacing;
    if (G.camps.some(near) || LAYER.sites.some(near)) continue;
    spawnCamp(r, x, z, campTier(hypot(x - CAMP.x, z - CAMP.z), far));
  }
  prepareGuardRoutes();
}

/** The hand-made map's fixed camps (G.scn.camp: their G.camps rows, -1 for one too close to the command centre);
 *  a boss camp's leader is a lot tougher. */
function fixedCamps(r: () => number): void {
  const doc = LAYER.doc;
  if (!doc) return;
  G.scn.camp = doc.camps.map((d, k) => {
    const p = LAYER.camps[k];
    if (hypot(p.x - CAMP.x, p.z - CAMP.z) < LAYER_RULE.campNear) return -1;
    const lead = spawnCamp(r, p.x, p.z, d.tier);
    if (d.boss && lead >= 0) zEmpower(lead, LAYER_RULE.bossHp, LAYER_RULE.bossSc, false);
    return G.camps.length - 1;
  });
}

/** One camp of `tier` at (x, z): the leader in the middle, the guards around it, all asleep. Returns the leader's
 *  zombie row (-1 when the horde store is full). */
function spawnCamp(r: () => number, x: number, z: number, tier: number): number {
  const k = G.camps.length;
  G.camps.push({ x, z, tier, left: 0, refilledAt: 0 });
  return fillCamp(k, tier, r, false);
}
