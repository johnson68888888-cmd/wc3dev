// Transform the baked release sample to the field or perch, using the same Y-up yaw as the skin palette.

import { FIRE_POT } from '../data/firebearer.ts';
import { RELEASE_POINTS as points } from '../data/release.ts';
import { MORTAR } from '../data/siege.ts';
import type { UnitKey } from '../data/units.ts';
import { SOLDIER } from '../data/units.ts';
import { groundY } from '../world/heights.ts';
import type { ProjOpts } from './proj-store.ts';
import type { Soldier } from './units.ts';

const origin = { x: 0, y: 0, z: 0 };
/** Borrowed until the next call. Projectile simulation takes its Y relative to the ground at the launch point. */
export function releaseAt(key: UnitKey, x: number, y: number, z: number, yaw: number, scale: number): typeof origin {
  const p =
    key === 'mortar' ||
    key === 'priest' ||
    key === 'ranger' ||
    key === 'sniper' ||
    key === 'firebearer' ||
    key === 'hero'
      ? points[key]
      : points.perch;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  origin.x = x + scale * (c * p[0] + s * p[2]);
  origin.z = z + scale * (c * p[2] - s * p[0]);
  origin.y = y + scale * p[1] - groundY(origin.x, origin.z);
  return origin;
}
export function fieldRelease(s: Soldier): typeof origin {
  return releaseAt(s.def.key, s.x, groundY(s.x, s.z), s.z, s.yaw, s.def.sc);
}
export function fieldShot(key: UnitKey): ProjOpts {
  if (key === 'mortar') return MORTAR.shot;
  if (key === 'sniper') return SOLDIER.sniperShot;
  if (key === 'ranger') return SOLDIER.rangerShot;
  return key === 'firebearer' ? FIRE_POT.shot : SOLDIER.arrow;
}
