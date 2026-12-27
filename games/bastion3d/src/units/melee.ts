// Melee soldiers: which zombies they can walk straight at, and the walk. A zombie behind a building, trees or a cliff
// is left alone, or both would push at the obstacle for good. No three / DOM.

import { hypot, lerpAngle } from '@wc3dev/core';
import { SOLDIER, WINDUP } from '../data/units.ts';
import { BOSS_DEF, ZT, ZTYPE } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { canHit } from '../sim/faction.ts';
import { losFree } from '../world/flow.ts';
import { soldierSpeed } from '../world/slope-speed.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { firstApproach } from './shot-mask.ts';
import { soldierRange, soldierRate } from './stat-mods.ts';
import type { Soldier } from './units.ts';
import { distanceOnly, zNearestExcept } from './z-nearest.ts';

/** Plant the feet on entry. Only a fresh attack must wait for the raised blade. */
export function beginAttack(s: Soldier): void {
  const windup = WINDUP[s.def.key];
  if (windup) {
    if (s.mode !== ANIM.attack) s.cd = Math.max(s.cd, windup * soldierRate(s));
    s.vx = 0;
    s.vz = 0;
  } else {
    s.vx *= SOLDIER.aimBrake;
    s.vz *= SOLDIER.aimBrake;
  }
  s.mode = ANIM.attack;
}

export function meleeContact(s: Soldier, i: number, range: number): boolean {
  const type = Z.type[i];
  const body = type === ZTYPE.boss && WINDUP[s.def.key] ? BOSS_DEF.torso : ZT[type].rad;
  return hypot(Z.x[i] - s.x, Z.z[i] - s.z) <= range + body;
}

let asking: Soldier;
const open = (i: number): boolean => meleeOpen(asking, i);

/** Melee unit `s` can hit zombie row i from here, or walk straight up to it. */
export const meleeOpen = (s: Soldier, i: number): boolean =>
  meleeContact(s, i, soldierRange(s)) || losFree(s.x, s.z, Z.x[i], Z.z[i], s.f);

/** Nearest zombie within `r` that melee unit `s` can walk straight at, or -1. */
export function meleeNearest(s: Soldier, r: number): number {
  if (distanceOnly()) {
    const i = firstApproach(s.x, s.z, r, soldierRange(s), s.f);
    if (i === -1 || (i >= 0 && Z.state[i] === ZSTATE.active && canHit(s.f, Z.f[i]) && meleeOpen(s, i))) return i;
  }
  asking = s;
  return zNearestExcept(s.x, s.z, r, -1, open, s.f);
}

/** Walk straight towards the current position of a target not yet in reach. */
export function closeIn(s: Soldier, zi: number, dt: number): void {
  const dx = Z.x[zi] - s.x;
  const dz = Z.z[zi] - s.z;
  const d = hypot(dx, dz);
  s.mode = ANIM.move;
  const sp = soldierSpeed(s, dx / d, dz / d);
  s.vx += ((dx / d) * sp - s.vx) * Math.min(1, SOLDIER.accel * dt);
  s.vz += ((dz / d) * sp - s.vz) * Math.min(1, SOLDIER.accel * dt);
  s.yaw = lerpAngle(s.yaw, Math.atan2(dx / d, dz / d), Math.min(1, SOLDIER.turn * dt));
}
