// Runs every faction's brain on its step slot (design/faction-ai.md 4.4): which faction has which brain is this one
// table; the player's faction has the build deputy, the horde its commander; allies plug theirs in here later.

import { G } from '../sim/game-state.ts';
import { type Brain, due, think } from './brain.ts';
import { DEPUTY_BRAIN } from './deputy.ts';
import { HORDE_BRAIN } from './horde.ts';

/** The brain of each faction (index = faction id), null for a faction no AI drives. */
const BRAINS: readonly (Brain | null)[] = [DEPUTY_BRAIN, HORDE_BRAIN, null];

/** Per step: each brain yields to its faction's commands; one whose slot comes up senses and, when it has something to
 *  do, thinks. */
export function aiStep(dt: number): void {
  for (let f = 0; f < BRAINS.length; f++) {
    const b = BRAINS[f];
    if (!b) continue;
    b.yieldStep();
    if (!due(G.step, Math.max(1, Math.round(b.period / dt)), f) || !b.sense()) continue;
    think(b);
  }
}
