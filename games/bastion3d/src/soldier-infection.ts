// A fallen soldier's body: it rises as a walker after SOLDIER.riseT; the hero's body just vanishes (the altar revives
// it).
import { HERO } from './data/hero.ts';
import { SOLDIER } from './data/units.ts';
import { ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import type { Soldier } from './units.ts';
import { zSpawn } from './zombies.ts';

/** Advances a dying soldier's body by dt. */
export function dyingStep(s: Soldier, dt: number): void {
  s.mt += dt;
  if (s.def.hero || s.def.summon) {
    if (s.mt > (s.def.summon ? 1 : HERO.bodyT)) s.dying = false;
    return;
  }
  if (s.mt <= SOLDIER.riseT) return;
  s.dying = false;
  zSpawn(ZTYPE.walker, s.x, s.z, true);
  G.infected++;
  EV.emit(E.soldierRise, s.x, 0, s.z);
}
