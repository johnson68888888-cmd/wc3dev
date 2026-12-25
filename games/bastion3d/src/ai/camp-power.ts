// What a neutral camp's guards are worth on the units/power.ts scale, for the hero's ranking and the army's push.

import { CAMPS } from '../data/camps.ts';
import { BROOD_STATS } from '../data/foe-stats.ts';
import { GUARD_STATS, HALL_POSTS, type HallSite } from '../data/hall-posts.ts';
import { type ZombieType, ZT } from '../data/zombies.ts';
import type { G } from '../sim/game-state.ts';
import { defPower } from '../units/power.ts';

// Only tier and clearing are public over fog. Estimate a full garrison without inspecting unseen guards.
function guardPower(t: ZombieType, health: number, hit: number): number {
  return defPower({
    dmg: t.dmg * hit,
    rate: t.rate,
    hp: t.hp * health,
    spd: t.spd,
    range: 0,
    armor: t.armor,
    evade: t.evade,
  });
}
/** Each camp tier's guard power (units/power.ts scale). The leader counts as an ordinary body of its size with a share
 *  of its health: the margins of the hero and the army (claim.ts, hero-move.ts, push.ts) are tuned to this estimate. */
const TIER_POWER = CAMPS.tiers.map((t, tier) => {
  let sum = guardPower(ZT[t.leader], BROOD_STATS[tier].hp / t.hpMul / ZT[t.leader].hp, t.pow);
  for (const k of t.guards) sum += guardPower(ZT[k], t.hpMul, t.pow);
  return sum;
});
const HALL_POWER = Object.fromEntries(
  Object.entries(HALL_POSTS).map(([k, { crew }]) => [
    k,
    crew.reduce((sum, id) => sum + defPower({ ...GUARD_STATS[id], range: 0 }), 0),
  ]),
) as Readonly<Record<HallSite, number>>;
/** The full garrison of camp `c`: a hall's by who keeps its door, any other's by its tier. */
export const campPower = (c: (typeof G.camps)[number]): number => (c.hall ? HALL_POWER[c.hall] : TIER_POWER[c.tier]);
