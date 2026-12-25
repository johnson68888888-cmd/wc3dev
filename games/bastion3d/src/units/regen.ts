// Per step: every living soldier regains its def.regen hp per s while it can be healed, and the hero its mana
// (data/vitals.ts). Allocation-free.
import { heroUnit } from '../heroes/hero.ts';
import { domainBoon } from '../scenario/domain-won.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { mend } from './ailments.ts';
import { SOL, type Soldier } from './units.ts';

export function regenStep(dt: number): void {
  const more = domainBoon('grove');
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k] as Soldier;
    if (!s.alive || s.dying || s.hp >= s.def.hp) continue;
    mend(s, (s.def.regen + (isAlly(HUMAN, s.f) ? more : 0)) * dt);
  }
  const h = heroUnit();
  if (h) G.hero.mp = Math.min(h.def.mana, G.hero.mp + h.def.manaRegen * dt);
}
