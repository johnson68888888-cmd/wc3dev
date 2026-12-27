// How fast a member of the horde walks: its own pace, a hunter's howl, and the hunter on the scent of blood.
import { ELITE_PASSIVE } from '../data/host-skills.ts';
import { hostType } from '../data/legion.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';

export function paceOf(i: number, plain: number): number {
  // Select the multiplier here. Merging a boxed speed with a cold call in walk allocates per ordinary walker.
  if (!Z.host[i] && Z.rage[i] <= 0) return plain;
  const howled = Z.rage[i] > G.time ? ELITE_PASSIVE.howl.pace : 1;
  const unit = hostType(Z.host[i]);
  const prey = unit?.id === 'E04' && Z.tgt[i] >= 0 ? SOL[Z.tgt[i]] : undefined;
  return plain * Math.max(howled, prey && prey.bleed > 0 ? ELITE_PASSIVE.scent : 1);
}
