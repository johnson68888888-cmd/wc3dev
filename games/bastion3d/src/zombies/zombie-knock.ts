// Pure splash knockback maths: the shove a zombie takes from a blast, written into a scratch vector.
import { KNOCK } from '../data/knockback.ts';

/** Shove written by knockShove, m. */
export const SHOVE = { x: 0, z: 0 };

/** Sets SHOVE to the push of a blast of `radius` on a body `dist` from its centre (dx, dz = body - centre); the shove
 *  is KNOCK.dist, falls off linearly with dist / radius and shrinks with bodyRad. Returns its length (0: no move). */
export function knockShove(dx: number, dz: number, dist: number, radius: number, bodyRad: number): number {
  SHOVE.x = SHOVE.z = 0;
  if (bodyRad >= KNOCK.heavyRad || dist <= 1e-6 || dist >= radius) return 0;
  const s = (KNOCK.dist * (1 - dist / radius) * (1 - bodyRad / KNOCK.heavyRad)) / dist;
  SHOVE.x = dx * s;
  SHOVE.z = dz * s;
  return Math.hypot(SHOVE.x, SHOVE.z);
}
