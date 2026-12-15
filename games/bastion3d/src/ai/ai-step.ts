// Stagger the two factions and the player's squads (design/autopilot.md 3).

import { ARMY } from '../data/army.ts';
import { G } from '../sim/game-state.ts';
import { ALLY_BRAIN } from './ally.ts';
import { squadThink } from './army.ts';
import { type Brain, due, think } from './brain.ts';
import { commandArmy } from './commander.ts';
import { playerDeputy } from './control-state.ts';
import { DEPUTY_BRAIN } from './deputy.ts';
import { HERO_BRAIN } from './hero-brain.ts';
import { HORDE_BRAIN } from './horde.ts';

/** The city and hero can also operate independently of full control. */
const BRAINS: readonly Brain[] = [DEPUTY_BRAIN, HORDE_BRAIN, HERO_BRAIN, ALLY_BRAIN];

/** Per step: each brain yields to its faction's commands; one whose slot comes up senses and, when it has something to
 *  do, thinks. */
export function aiStep(dt: number): void {
  fullStep(dt);
  for (let slot = 0; slot < BRAINS.length; slot++) {
    const b = BRAINS[slot];
    b.yieldStep();
    if (!due(G.step, Math.max(1, Math.round(b.period / dt)), slot) || !b.sense()) continue;
    think(b);
  }
}

function fullStep(dt: number): void {
  const d = playerDeputy();
  if (d.army) {
    d.fullSteps++;
    if (G.founded && !G.over) {
      if (!d.army.thinks || due(G.step, Math.round(ARMY.command / dt), 3)) commandArmy(d.army);
      const slot = (G.step % Math.round(ARMY.think / dt)) - 1;
      if (slot >= 0 && slot <= ARMY.sortie) squadThink(d.army, slot);
    }
  }
}
