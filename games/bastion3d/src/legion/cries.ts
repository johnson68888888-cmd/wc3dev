// Passives that the damage pipeline asks about. No imports of the soldier store here (import cycle): a siren's last
// cry waits in CRIES until skills.ts sounds it in the same step.
import { ELITE_PASSIVE } from '../data/host-skills.ts';
import { hostType } from '../data/legion.ts';
import { Z } from '../zombies/zombies.ts';

export const CRIES: { x: number; z: number; f: number }[] = [];
/** Row i of the legion fell. */
export function hostFell(i: number): void {
  if (hostType(Z.host[i])?.id === 'E06') CRIES.push({ x: Z.x[i], z: Z.z[i], f: Z.f[i] });
}
/** Share of a wound that gets through: the guard hardens as it bleeds. */
export function hostHide(i: number): number {
  if (hostType(Z.host[i])?.id !== 'E02') return 1;
  return 1 - ELITE_PASSIVE.hide * (1 - Math.max(0, Z.hp[i] / Z.mhp[i]));
}
