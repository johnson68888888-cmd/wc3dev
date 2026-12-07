// Neutral camps (data/camps.ts): placed on a new map with their sleeping guards; the hero picks up dropped items.
import { hypot, rng, TAU } from '@wc3dev/core';
import { CAMPS } from './data/camps.ts';
import { BASE_SIZE } from './data/map.ts';
import { ZRANK } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { blockedAt, cellX, cellZ, HALF, MAP } from './grid.ts';
import { heroRefresh, heroUnit, ITEM_KEYS } from './hero.ts';
import { freeCellsWhere } from './waves.ts';
import { Z, type ZType, zEmpower, zSpawn } from './zombies.ts';

/** Camps on a map of half-size `half`: CAMPS.count scaled by the ring's area. */
export function campCount(half: number): number {
  const ring = (h: number): number => (h - CAMPS.edge) ** 2 - CAMPS.near ** 2;
  return Math.max(0, Math.round((CAMPS.count * ring(half)) / ring(BASE_SIZE / 2)));
}

/** Tier index of a camp centred `d` m from the command centre. */
export const campTier = (d: number): number => CAMPS.tiers.findIndex((t) => d <= t.upTo);

/** Places the camps of a new game (fixed per map, independent of the sim seed and difficulty) into G.camps. */
export function placeCamps(): void {
  const r = rng(MAP.seed * 7 + 3);
  const r1 = HALF - CAMPS.edge;
  const cand = freeCellsWhere((x, z) => {
    const d = hypot(x, z);
    return d > CAMPS.near && d < r1;
  });
  const want = campCount(HALF);
  for (let k = 0; k < CAMPS.tries && G.camps.length < want; k++) {
    const c = cand[Math.floor(r() * cand.length)];
    if (c === undefined) break;
    const x = cellX(c);
    const z = cellZ(c);
    if (G.camps.some((o) => hypot(o.x - x, o.z - z) < CAMPS.spacing)) continue;
    spawnCamp(r, x, z);
  }
}

/** One camp at (x, z): the leader in the middle, the guards around it, all asleep. */
function spawnCamp(r: () => number, x: number, z: number): void {
  const tier = campTier(hypot(x, z));
  const T = CAMPS.tiers[tier];
  const k = G.camps.length;
  const camp = { x, z, tier, left: 0 };
  G.camps.push(camp);
  const guard = (type: ZType, px: number, pz: number, lead: boolean): void => {
    const i = zSpawn(type, px, pz, false);
    if (i < 0) return;
    Z.camp[i] = k + 1;
    if (lead) Z.rank[i] = ZRANK.leader;
    zEmpower(i, lead ? T.leaderHp * T.hpMul : T.hpMul, lead ? T.leaderSc : 1, lead);
    camp.left++;
  };
  guard(T.leader, x, z, true);
  for (const type of T.guards) {
    const a = r() * TAU;
    const rr = (0.5 + 0.5 * r()) * CAMPS.radius;
    const px = x + Math.cos(a) * rr;
    const pz = z + Math.sin(a) * rr;
    if (!blockedAt(px, pz)) guard(type, px, pz, false);
  }
}

/** Per step: the living hero picks up items within CAMPS.pickR while it has a free slot. */
export function lootStep(): void {
  if (!G.loot.length) return;
  const s = heroUnit();
  if (!s) return;
  const items = G.hero.items;
  for (let k = G.loot.length - 1; k >= 0; k--) {
    const l = G.loot[k];
    const slot = items.indexOf(null);
    if (slot < 0) return;
    if (hypot(l.x - s.x, l.z - s.z) > CAMPS.pickR) continue;
    items[slot] = l.item;
    G.loot.splice(k, 1);
    heroRefresh();
    EV.emit(E.lootPick, l.x, 0, l.z, ITEM_KEYS.indexOf(l.item));
  }
}
