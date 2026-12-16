// The delayed rim follows a planted slam only. A charge never schedules a second blow.
import { BOSS_PHASE as BP, BOSS_DEF as D, ZT, ZTYPE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { SOL, uDamage } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';

const center = { x: 0, z: 0 };
export function slamPoint(i: number): typeof center {
  center.x = Z.x[i] + Math.sin(Z.yaw[i]) * D.reach;
  center.z = Z.z[i] + Math.cos(Z.yaw[i]) * D.reach;
  return center;
}

export function aftershock(i: number): void {
  const { x, z } = slamPoint(i);
  EV.emit(E.bossEcho, x, 0, z, BP.echoR);
  for (const s of SOL) {
    if (!s.alive || !canHit(Z.f[i], s.f)) continue;
    const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d2 >= D.impactR ** 2 && d2 <= BP.echoR ** 2) uDamage(s, BP.echoDmg, ZT[ZTYPE.boss].atkType, Z.f[i]);
  }
}
