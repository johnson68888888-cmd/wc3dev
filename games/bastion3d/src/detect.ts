// Stealth: shades (ZRANK.shade) cloak and can't be targeted or picked unless a detector (a lit building: a brazier or
// a burning one) is within its radius. The detector list is derived (never saved) and refreshed every VISION.step
// steps, like the fog of war, and on new game / load.
import { BLD, type Building } from './buildings.ts';
import { BLD_RULES } from './data/building-rules.ts';
import { VISION } from './data/game.ts';
import { cloakHides, DET, detectPush } from './detect-state.ts';
import { G } from './game-state.ts';
import { Z, ZSTATE } from './zombies.ts';

/** Zombie row i is not dying and can be targeted: not a shade, or one within a detector's radius. */
export const targetable = (i: number): boolean => Z.state[i] !== ZSTATE.dying && isDetected(i);

/** Zombie row i is not a shade, or one within a detector's radius. */
export const isDetected = (i: number): boolean => !cloakHides(Z.rank, Z.x, Z.z, i);

/** Building b is finished and lit: it carries a brazier (`light`) or burns (hp below BLD_RULES.ignite). Fire keeps its
 *  sight at night (vision.ts) and reveals shades. */
export const bLit = (b: Building): boolean => b.done && (b.def.light === true || b.hp < b.mhp * BLD_RULES.ignite);

/** Rebuilds the detector list from the lit buildings standing now: radius `detect`, else sight; night keeps it. */
export function detectUpdate(): void {
  DET.n = 0;
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (b.alive && bLit(b)) detectPush(b.x, b.z, b.def.detect ?? b.def.sight);
  }
}

/** System: refreshes the list every VISION.step steps. */
export function detectStep(): void {
  if (G.step % VISION.step === 0) detectUpdate();
}
