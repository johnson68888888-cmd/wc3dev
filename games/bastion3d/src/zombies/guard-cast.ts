// Field guardians start their own cast in place of the ordinary melee windup.
import { openCast } from '../caldera/combat.ts';
import { courtOf } from '../data/court-wild.ts';
import { ZRANK } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { stagCast } from '../thornwood/stag.ts';
import { GUEST } from '../units/guest.ts';
import type { Soldier } from '../units/units.ts';
import { Z } from './zombies.ts';
export function startsCast(i: number, tg: Soldier, steer: { idle: boolean }): boolean {
  if (courtOf(Z.rank[i])) {
    if (!GUEST.rules.strike(i, tg)) return false;
    steer.idle = true;
    return true;
  }
  if (Z.rank[i] === ZRANK.stag) {
    if (!stagCast(tg.x, tg.z)) return false;
    Z.yaw[i] = G.stag?.marks[G.stag.cast].yaw ?? Z.yaw[i];
  } else {
    if (Z.rank[i] !== ZRANK.caldera || !openCast(Z.x[i], Z.z[i], tg.x, tg.z)) return false;
    Z.yaw[i] = G.furnace?.yaw ?? Z.yaw[i];
  }
  Z.mode[i] = ANIM.idle;
  Z.mt[i] = Z.vx[i] = Z.vz[i] = 0;
  steer.idle = true;
  return true;
}
