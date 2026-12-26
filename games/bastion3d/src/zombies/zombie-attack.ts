// The attack clock owns both the contact tick and the building hit.
import { type Building, bDamage } from '../buildings/buildings.ts';
import { FURNACE } from '../data/caldera.ts';
import { lordOf } from '../data/lords.ts';
import { fieldRank, guardOffset, ZOMBIE, type ZombieType, ZRANK } from '../data/zombies.ts';
import { frostArmorHit } from '../heroes/lich-skills.ts';
import { shieldStruck } from '../heroes/shield-wall.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { blowOn } from '../units/combat-stats.ts';
import type { Soldier } from '../units/units.ts';
import { engageFather } from './father.ts';
import { rankBurst, structureContact } from './rank-burst.ts';
import { zBldPow, zPow } from './zombie-power.ts';
import { Z } from './zombies.ts';

/** Hits at ZOMBIE.hitAt of each attack cycle. */
export function zombieAttack(
  i: number,
  dt: number,
  T: ZombieType,
  steer: { atkB: Building | null; atkU: Soldier | null },
): void {
  const rank = Z.rank[i];

  if (rank === ZRANK.father && steer.atkU) {
    engageFather(i, dt, steer.atkU);
    return;
  }
  if (contactTick(i, dt, T, rank)) {
    plainContact(i, rank);
    if (steer.atkU) {
      const damage = T.dmg * zPow(i);
      if (burstRank(rank)) rankBurst(i, steer.atkU);
      shieldStruck(steer.atkU, i);
      blowOn(steer.atkU, damage, T.atkType, Z.f[i], i);
      frostArmorHit(steer.atkU, i);
    } else if (steer.atkB?.alive) {
      if (!lordOf(rank)) structureContact(i, steer.atkB);
      bDamage(steer.atkB, T.bdmg * zBldPow(i, steer.atkB.def.key, steer.atkB.lv), T.atkType, Z.f[i]);
    }
  }
  const brake = brakeRate(rank);
  Z.vx[i] *= brake;
  Z.vz[i] *= brake;
}

function plainContact(i: number, rank: number): void {
  if (rank === ZRANK.none || rank === ZRANK.bloat || rank === ZRANK.breaker)
    EV.emit(E.zombieBlow, Z.x[i], 0, Z.z[i], rank, Z.type[i]);
}

function contactTick(i: number, dt: number, T: ZombieType, rank: number): boolean {
  if (Z.mode[i] !== ANIM.attack) {
    Z.mode[i] = ANIM.attack;
    Z.mt[i] = 0;
  }
  const phase = guardOffset(rank, Z.vr[i]);
  const contact = fieldRank(rank) ? FURNACE.contact : ZOMBIE.hitAt;
  const u0 = (Z.mt[i] / T.rate + phase) % 1;
  Z.mt[i] += dt;
  const u1 = (Z.mt[i] / T.rate + phase) % 1;
  return u0 < contact && (u1 >= contact || u1 < u0);
}

function burstRank(rank: number): boolean {
  return rank !== 0 && !fieldRank(rank);
}
function brakeRate(rank: number): number {
  return rank && rank !== ZRANK.bloat ? 0 : ZOMBIE.atkBrake;
}
