// What the widow's blows have in common: her share of an ordinary blow, the pact it seals, and the pact it calls in.
import { BLOOD_PACT, WIDOW } from '../data/calamity-widow.ts';
import { omen } from './arena.ts';
import type { Calamity } from './calamity.ts';
import { floorY } from './lens.ts';
import { PACTS } from './marks.ts';
import { alivePrey, mangle, type Prey, throwPrey, whereIs } from './prey.ts';

/** Wounds p and seals one more mark; walls have no blood. */
export function bloodlet(p: Prey, share: number): void {
  mangle(p, WIDOW.dmg * share);
  if (p.kind !== 'wall' && alivePrey(p)) PACTS.add(p);
}
/** Calls in the pact with everyone of them whose count is full: it bursts, and she drinks of it. */
export function callIn(m: Calamity, list: readonly Prey[]): void {
  for (const p of list) {
    if (!PACTS.spend(p)) continue;
    omen('bloom', p.x, floorY(p.x, p.z), p.z, m.yaw, 1.4);
    m.heal(mangle(p, WIDOW.dmg * BLOOD_PACT.share) * BLOOD_PACT.heals);
  }
}
/** Away from (x, z). */
export function drivePrey(p: Prey, x: number, z: number, far: number): void {
  const d = Math.hypot(p.x - x, p.z - z) || 1;
  throwPrey(p, (p.x - x) / d, (p.z - z) / d, far);
}
/** Where they are, two numbers each. */
export const spotsOf = (list: readonly Prey[]): number[] => list.map(whereIs).flatMap((p) => [p.x, p.z]);
