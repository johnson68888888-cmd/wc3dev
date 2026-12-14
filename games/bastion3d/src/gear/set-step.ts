// Per-step set bonus state: whether the wall guards' third piece shields soldiers now (data/sets.ts). No DOM.
import { BLD } from '../buildings/buildings.ts';
import { SETS } from '../data/sets.ts';
import { G } from '../sim/game-state.ts';
import { setLive } from './sets.ts';

/** End of a step: G.hero.guard for the next one (three wall-guard pieces and the hero near a standing wall). */
export function setStep(): void {
  const W = SETS.wall;
  const h = G.hero;
  h.guard = false;
  if (setLive('wall') < 3) return;
  for (const b of BLD) {
    if (!b.alive || !b.def.wall) continue;
    if (Math.max(Math.abs(b.x - h.x), Math.abs(b.z - h.z)) <= W.wallR) {
      h.guard = true;
      return;
    }
  }
}
