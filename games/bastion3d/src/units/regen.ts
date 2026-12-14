// Per step: every living soldier regains its def.regen hp per s while it can be healed, and the hero its mana
// (data/vitals.ts). Allocation-free.
import { healable } from '../gear/curses.ts';
import { heroUnit } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier } from './units.ts';

export function regenStep(dt: number): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k] as Soldier;
    if (!s.alive || s.dying || s.hp >= s.def.hp || !healable(s)) continue;
    s.hp = Math.min(s.def.hp, s.hp + s.def.regen * dt);
  }
  const h = heroUnit();
  if (h) G.hero.mp = Math.min(h.def.mana, G.hero.mp + h.def.manaRegen * dt);
}
