// The recruited stag's aura follows him. Do not overwrite an independent frost slow on the same zombie.
import { BLOOD_THIRST } from '../data/thornwood-skills.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { Z, zBoss, zId } from '../zombies/zombies.ts';

export function drainedZombie(i: number): boolean {
  const c = G.stag;
  if (!c?.alive || c.ally < 0) return false;
  return (Z.x[i] - c.x) ** 2 + (Z.z[i] - c.z) ** 2 <= BLOOD_THIRST.radius ** 2 && !zBoss(i) && canHit(c.f, Z.f[i]);
}

export function sunderLeft(i: number): number {
  const c = G.stag;
  return c && c.breakUntil > G.time && c.broken.includes(zId(i)) ? c.breakUntil - G.time : 0;
}
