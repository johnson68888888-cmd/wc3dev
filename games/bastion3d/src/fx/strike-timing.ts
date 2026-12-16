// Pure trajectories in normalized cast time. Ground contact coincides with the simulation event.
import { BOSS_DEF, BOSS_PHASE, ZOMBIE } from '../data/zombies.ts';

export const echoStart = BOSS_DEF.impactR / BOSS_PHASE.echoR;

export function descent(phase: number): number {
  const u = Math.max(0, Math.min(1, 1 - (ZOMBIE.hitAt - phase) / 0.38));
  return 1 - u ** 3.7;
}

/** The delay follows the fracture outwards. Chunks rise fast, hang, and sink with different weights. */
export function upheaval(t: number, distance: number, size: number): number {
  const u = Math.max(0, t - 0.13 * distance);
  const rise = Math.min(1, u * 6.4);
  const settle = Math.min(1, Math.max(0, u - 0.19 - 0.26 * size) * 2.46);
  return (1 - (1 - rise) ** 3) * (1 - settle ** 2);
}
