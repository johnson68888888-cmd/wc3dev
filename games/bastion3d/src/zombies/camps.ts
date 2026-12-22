// Neutral camps (data/camps.ts): placed on a new map with their sleeping guards (gear: loot.ts, pickup.ts).
import { hypot, rng } from '@wc3dev/core';
import { furnaceState } from '../caldera/state.ts';
import { CAMPS } from '../data/camps.ts';
import { WILDLIFE, type Wildlife } from '../data/frontier.ts';
import { LORD_RANK, lordCamp, lordOf } from '../data/lords.ts';
import { BASE_SIZE, MAP_SIZES } from '../data/map.ts';
import { LAYER_RULE, type MapLayer } from '../data/map-layer.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { CAMP_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { stagState } from '../thornwood/stag-state.ts';
import { fDist, nearestFree } from '../world/flow.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gLevel, HALF, MAP, N } from '../world/grid.ts';
import { fillCamp } from './camp-guards.ts';
import { placeCourt } from './court-camp.ts';
import { prepareGuardRoutes } from './guard-flow.ts';
import { freeCellsInRing } from './waves.ts';
import { zEmpower } from './zombie-power.ts';
import { Z, zId, zSpawn } from './zombies.ts';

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

// A manually founded capital may cover a promised encounter. Move its camp, keeping
// the authored anchor immutable across restarts and leaving the forest intact.
function alternateCamp(required: boolean): { x: number; z: number } | undefined {
  if (!required || MAP.size !== 'vast') return;
  const candidates = freeCellsInRing(CAMPS.near, HALF - CAMPS.edge);
  for (const c of candidates) {
    const x = cellX(c);
    const z = cellZ(c);
    const close = (p: { x: number; z: number }) => hypot(p.x - x, p.z - z) < CAMPS.spacing;
    if (G.camps.some(close) || LAYER.camps.some(close) || LAYER.sites.some(close)) continue;
    if (cleared(c)) return { x, z };
  }
  return;
}
function cleared(c: number): boolean {
  for (let dz = -3; dz <= 3; dz++)
    for (let dx = -3; dx <= 3; dx++) {
      const p = c + dz * N + dx;
      if (gBlock[p] !== CELL.free || gLevel[p] !== gLevel[c]) return false;
    }
  return true;
}

/** Guards of the court this near the command centre are dropped, m. */
const COURT_NEAR = 16;
/** Camp k's spot, or nothing when the capital is too near it. */
function campSpot(k: number, d: MapLayer['camps'][number]): { x: number; z: number } | undefined {
  const anchor = LAYER.camps[k];
  const away = hypot(anchor.x - CAMP.x, anchor.z - CAMP.z);
  // the court's guards belong to their landmark: they stay unless the capital stands on them
  if (d.court) return away < COURT_NEAR ? undefined : anchor;
  return away < LAYER_RULE.campNear ? alternateCamp(!!d.wild || !!lordCamp(d.id)) : anchor;
}
/** The hand-made map's fixed camps (G.scn.camp: their G.camps rows, -1 for one too close to the command centre);
 *  a boss camp's leader is a lot tougher. */
function fixedCamps(r: () => number): void {
  const doc = LAYER.doc;
  if (!doc) return;
  G.scn.camp = doc.camps.map((d, k) => {
    const p = campSpot(k, d);
    if (!p) return -1;
    if (d.court) return placeCourt(p.x, p.z, d.court);
    if (d.wild) return placeWild(p.x, p.z, d.wild);
    const lord = lordCamp(d.id);
    if (lord) return placeGuardian(p.x, p.z, d.tier, lord.rank);
    const lead = spawnCamp(r, p.x, p.z, d.tier);
    if (d.boss && lead >= 0) {
      zEmpower(lead, LAYER_RULE.bossHp, LAYER_RULE.bossSc, false);
      G.camps[G.camps.length - 1].chief = zId(lead);
    }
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

// Keep the arena reachable even on a dense, customised front. No generic guard, camp mesh or wave membership.
function placeGuardian(cx: number, cz: number, tier: number, rank: number): number {
  const lord = lordOf(rank);
  if (!lord) return -1;
  const cell = nearestFree(cellIdx(cx, cz), (c) => Number.isFinite(fDist[c]));
  if (cell < 0) return -1;
  const x = cellX(cell);
  const z = cellZ(cell);
  const i = zSpawn(ZTYPE.fat, x, z, false);
  if (i < 0) return -1;
  const k = G.camps.length;
  G.camps.push({ x, z, tier, left: 1, refilledAt: 0, chief: zId(i) });
  Z.rank[i] = rank;
  Z.camp[i] = k + 1;
  Z.f[i] = CAMP_F;
  Z.sc[i] = (lord.sc * 0.56) / ZT[ZTYPE.fat].hitY;
  Z.yaw[i] = Z.pyaw[i] = Math.atan2(CAMP.x - x, CAMP.z - z);
  zEmpower(i, lord.hp / ZT[ZTYPE.fat].hp, 1, false);
  if (rank === LORD_RANK.stag) G.stag = stagState(k, zId(i), CAMP_F);
  else G.furnace = furnaceState(k, zId(i));
  return k;
}

// One pack shares its wake, leash, loot and clear counter. The wolves form a triangle around the den.
function placeWild(x: number, z: number, wild: Wildlife): number {
  const def = WILDLIFE[wild];
  const k = G.camps.length;
  const type = wild === 'wolf' || wild === 'web-spider' ? ZTYPE.runner : ZTYPE.fat;
  const camp = { x, z, wild, tier: def.tier, left: 0, refilledAt: 0 };
  for (let member = 0; member < def.count; member++) {
    const angle = (member * 2 * Math.PI) / def.count;
    const r = def.count === 1 ? 0 : 1.65;
    const i = zSpawn(type, x + r * Math.cos(angle), z + r * Math.sin(angle), false);
    if (i < 0) break;
    camp.left++;
    Z.rank[i] = def.rank;
    Z.camp[i] = k + 1;
    Z.f[i] = CAMP_F;
    Z.hp[i] = Z.mhp[i] = def.hp;
    Z.sc[i] = (def.height * 0.58) / ZT[type].hitY;
    Z.yaw[i] = Z.pyaw[i] = Math.atan2(CAMP.x - x, CAMP.z - z);
  }
  if (!camp.left) return -1;
  G.camps.push(camp);
  return k;
}
