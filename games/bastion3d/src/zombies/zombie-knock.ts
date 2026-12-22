// Pure splash knockback maths: the shove a zombie takes from a blast, written into a scratch vector.
import { KNOCK } from '../data/knockback.ts';

/** Shove written by knockShove, m. */
export const SHOVE = { x: 0, z: 0 };

/** Sets SHOVE to the push of a blast of `radius` on a body (dx, dz) from its centre: KNOCK.dist, falling off linearly
 *  with dist / radius and smaller for a wider body. Measured from where the body stands now: the spatial hash may
 *  still hold the place an earlier blast of the same step threw it from. Returns its length (0: no move). */
export function knockShove(dx: number, dz: number, radius: number, bodyRad: number): number {
  const dist = Math.hypot(dx, dz);
  SHOVE.x = SHOVE.z = 0;
  if (bodyRad >= KNOCK.heavyRad || dist <= 1e-6 || dist >= radius) return 0;
  const s = (KNOCK.dist * (1 - dist / radius) * (1 - bodyRad / KNOCK.heavyRad)) / dist;
  SHOVE.x = dx * s;
  SHOVE.z = dz * s;
  return Math.hypot(SHOVE.x, SHOVE.z);
}
