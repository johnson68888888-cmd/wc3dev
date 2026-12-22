// Pure trajectories in normalized cast time. Ground contact coincides with the simulation event.
import { BOSS_DEF, BOSS_PHASE, ZOMBIE } from '../data/zombies.ts';

export const echoStart = BOSS_DEF.impactR / BOSS_PHASE.echoR;

export function descent(phase: number): number {
  const u = Math.max(0, Math.min(1, 1 - (ZOMBIE.hitAt - phase) / 0.38));
  return 1 - u ** 3.7;
}
