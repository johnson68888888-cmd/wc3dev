// The player's side scouts enemy buildings: one that came into sight once stays marked (b.seen) for the map, the
// view and the player's targeting, as in WC3. Runs with each vision refresh.

import { VISION } from '../data/game.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { inSight } from '../world/vision.ts';
import { BLD, type Building } from './buildings.ts';
import { recordIntel } from './intel.ts';

/** Marks enemy buildings that any wall or the middle of is in sight now. */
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
/** Metres between two looks along a wall: a great hall hides its own middle and far corners from who faces it. */
const LOOK = 2.5;
/** Metres before the wall: the view's 2 m cells that hold the wall itself may be hidden by it. */
const FOOT = 1.2;
function wallInSight(b: Building, x: number, z: number, along: boolean): boolean {
  const n = Math.ceil((2 * (along ? x : z)) / LOOK);
  for (let k = 0; k <= n; k++) {
    const u = (2 * k) / n - 1;
    const [dx, dz] = along ? [u * x, z + FOOT] : [x + FOOT, u * z];
    if (inSight(b.x + dx, b.z + dz) || inSight(b.x - dx, b.z - dz)) return true;
  }
  return false;
}
function visibleFootprint(b: Building): boolean {
  const x = b.def.w / 2;
  const z = (b.def.depth ?? b.def.w) / 2;
  return inSight(b.x, b.z) || wallInSight(b, x, z, true) || wallInSight(b, x, z, false);
}
export const inspectable = (b: Building): boolean => b.seen && (isAlly(HUMAN, b.f) || visibleFootprint(b));
