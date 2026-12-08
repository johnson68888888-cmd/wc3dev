// Stealth: shades (ZRANK.shade) cloak and can't be targeted or picked unless a detector (a building with `detect`)
// is within its radius. The detector list is derived (never saved) and refreshed every VISION.step steps, like the
// fog of war, and on new game / load.
import { BLD } from './buildings.ts';
import { VISION } from './data/game.ts';
import { cloakHides, DET, detectPush } from './detect-state.ts';
import { G, sight } from './game-state.ts';
import { Z, ZSTATE } from './zombies.ts';

/** Zombie row i is not dying and can be targeted: not a shade, or one within a detector's radius. */
export const targetable = (i: number): boolean => Z.state[i] !== ZSTATE.dying && isDetected(i);

/** Zombie row i is not a shade, or one within a detector's radius. */
export const isDetected = (i: number): boolean => !cloakHides(Z.rank, Z.x, Z.z, i);

/** Rebuilds the detector list from the finished buildings standing now (radius × the night factor like range). */
export function detectUpdate(): void {
  DET.n = 0;
  const f = sight();
  for (const b of BLD) if (b.alive && b.done && b.def.detect) detectPush(b.x, b.z, b.def.detect * f);
}

/** System: refreshes the list every VISION.step steps. */
export function detectStep(): void {
  if (G.step % VISION.step === 0) detectUpdate();
}
