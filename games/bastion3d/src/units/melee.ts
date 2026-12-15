// Melee soldiers: which zombies they can walk straight at, and the walk. A zombie behind a building, trees or a cliff
// is left alone, or both would push at the obstacle for good. No three / DOM.

import { hypot, lerpAngle } from '@wc3dev/core';
import { SOLDIER } from '../data/units.ts';
import { ZT } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { losFree } from '../world/flow.ts';
import { soldierSpeed } from '../world/slope-speed.ts';
import { Z } from '../zombies/zombies.ts';
import { soldierRange } from './stat-mods.ts';
import type { Soldier } from './units.ts';
import { zNearestExcept } from './z-nearest.ts';

let asking: Soldier;
const open = (i: number): boolean => meleeOpen(asking, i);

/** Melee unit `s` can hit zombie row i from here, or walk straight up to it. */
export const meleeOpen = (s: Soldier, i: number): boolean =>
  hypot(Z.x[i] - s.x, Z.z[i] - s.z) <= soldierRange(s) + ZT[Z.type[i]].rad || losFree(s.x, s.z, Z.x[i], Z.z[i]);

/** Nearest zombie within `r` that melee unit `s` can walk straight at, or -1. */
export function meleeNearest(s: Soldier, r: number): number {
  asking = s;
  return zNearestExcept(s.x, s.z, r, -1, open, s.f);
}

/** Melee: walks straight at an acquired zombie not yet in reach. */
export function closeIn(s: Soldier, zi: number): void {
  const dx = Z.x[zi] - s.x;
  const dz = Z.z[zi] - s.z;
  const d = hypot(dx, dz);
  s.mode = ANIM.move;
  const sp = soldierSpeed(s, dx / d, dz / d);
  s.vx += ((dx / d) * sp - s.vx) * Math.min(1, SOLDIER.accel / 20);
  s.vz += ((dz / d) * sp - s.vz) * Math.min(1, SOLDIER.accel / 20);
  s.yaw = lerpAngle(s.yaw, Math.atan2(dx / d, dz / d), Math.min(1, SOLDIER.turn / 20));
}
