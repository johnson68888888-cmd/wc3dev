// The player's side scouts enemy buildings: one that came into sight once stays marked (b.seen) for the map, the
// view and the player's targeting, as in WC3. Runs with each vision refresh.
import { VISION } from '../data/game.ts';
import { G } from '../sim/game-state.ts';
import { inSight } from '../world/vision.ts';
import { BLD } from './buildings.ts';

/** Marks enemy buildings that any corner or the middle of is in sight now. */
export function scoutStep(): void {
  if (G.step % VISION.step !== 0) return;
  for (const b of BLD) {
    if (!b.alive || b.seen) continue;
    const h = b.def.w / 2;
    b.seen =
      inSight(b.x, b.z) ||
      inSight(b.x - h, b.z - h) ||
      inSight(b.x + h, b.z - h) ||
      inSight(b.x - h, b.z + h) ||
      inSight(b.x + h, b.z + h);
  }
}
