// The player's side scouts enemy buildings: one that came into sight once stays marked (b.seen) for the map, the
// view and the player's targeting, as in WC3. Runs with each vision refresh.

import { VISION } from '../data/game.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { inSight } from '../world/vision.ts';
import { BLD, type Building } from './buildings.ts';
import { recordIntel } from './intel.ts';

/** Marks enemy buildings that any corner or the middle of is in sight now. */
export function scoutStep(): void {
  if (G.step % VISION.step !== 0) return;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || (b.seen && isAlly(HUMAN, b.f))) continue;
    if (!visibleFootprint(b)) continue;
    b.seen = true;
    recordIntel(b);
  }
}
function visibleFootprint(b: Building): boolean {
  const x = b.def.w / 2;
  const z = (b.def.depth ?? b.def.w) / 2;
  return (
    inSight(b.x, b.z) ||
    inSight(b.x - x, b.z - z) ||
    inSight(b.x + x, b.z - z) ||
    inSight(b.x - x, b.z + z) ||
    inSight(b.x + x, b.z + z)
  );
}
export const inspectable = (b: Building): boolean => b.seen && (isAlly(HUMAN, b.f) || visibleFootprint(b));
