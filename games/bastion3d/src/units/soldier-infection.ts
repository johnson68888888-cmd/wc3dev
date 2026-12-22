// A fallen soldier's body: it rises as a walker after SOLDIER.riseT; the hero's body just vanishes (the altar revives
// it).

import { HERO } from '../data/hero.ts';
import { isGiant } from '../data/lords.ts';
import { SOLDIER } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { zSpawn } from '../zombies/zombies.ts';
import type { Soldier } from './units.ts';

/** Advances a dying soldier's body by dt. */
export function dyingStep(s: Soldier, dt: number): void {
  s.mt += dt;
  if (s.def.hero || s.def.summon || s.def.guest || isGiant(s.def.key)) {
    if (s.mt > (s.def.summon ? 1 : HERO.bodyT)) s.dying = false;
    return;
  }
  if (s.mt <= SOLDIER.riseT) return;
  s.dying = false;
  if (s.sanctified) return;
  zSpawn(ZTYPE.walker, s.x, s.z, true);
  G.infected++;
  EV.emit(E.soldierRise, s.x, 0, s.z);
}
