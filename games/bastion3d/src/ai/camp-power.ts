// What a neutral camp's guards are worth on the units/power.ts scale, for the hero's ranking and the army's push.
import { CAMPS } from '../data/camps.ts';
import { type ZombieType, ZT } from '../data/zombies.ts';
import { defPower } from '../units/power.ts';

// Only tier and clearing are public over fog. Estimate a full garrison without inspecting unseen guards.
function guardPower(t: ZombieType, health: number, hit: number): number {
  return defPower({
    dmg: t.dmg * hit,
    rate: t.atk,
    hp: t.hp * health,
    spd: t.spd,
    range: 0,
    armor: t.armor,
    evade: t.evade,
  });
}
/** Each camp tier's guard power (units/power.ts scale). */
export const CAMP_POWER = CAMPS.tiers.map((t) => {
  let sum = guardPower(ZT[t.leader], t.leaderHp, t.pow);
  for (const k of t.guards) sum += guardPower(ZT[k], t.hpMul, t.pow);
  return sum;
});
