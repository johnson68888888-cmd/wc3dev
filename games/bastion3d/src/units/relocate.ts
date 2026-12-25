// Puts a body of the match somewhere else at once, without a slide between.
import { Z } from '../zombies/zombies.ts';
import { rowOf, soldierOf } from './foes.ts';
import { solMoved } from './soldier-grid.ts';

/** `key` as a foe's (foes.ts). */
export function relocate(key: number, x: number, z: number): void {
  const i = rowOf(key);
  if (i >= 0) {
    Z.x[i] = Z.px[i] = x;
    Z.z[i] = Z.pz[i] = z;
    return;
  }
  const s = soldierOf(key);
  if (!s) return;
  s.x = s.px = x;
  s.z = s.pz = z;
  solMoved(s.slot);
}
