// Runs the build deputy, horde commander and hero brain on separate step slots (design/faction-ai.md 4.4).

import { G } from '../sim/game-state.ts';
import { type Brain, due, think } from './brain.ts';
import { DEPUTY_BRAIN } from './deputy.ts';
import { HERO_BRAIN } from './hero-brain.ts';
import { HORDE_BRAIN } from './horde.ts';

/** Stagger by brain slot. The player has two independent brains. */
const BRAINS: readonly Brain[] = [DEPUTY_BRAIN, HORDE_BRAIN, HERO_BRAIN];

/** Per step: each brain yields to its faction's commands; one whose slot comes up senses and, when it has something to
 *  do, thinks. */
export function aiStep(dt: number): void {
  for (let slot = 0; slot < BRAINS.length; slot++) {
    const b = BRAINS[slot];
    b.yieldStep();
    if (!due(G.step, Math.max(1, Math.round(b.period / dt)), slot) || !b.sense()) continue;
    think(b);
  }
}
