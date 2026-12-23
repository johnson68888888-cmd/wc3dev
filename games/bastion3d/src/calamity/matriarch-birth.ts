// How the matriarch leaves her nest: she hangs upright under her hatch, feeling for the way out with her scythes, and
// one clip brings her up through it and down on her belly before it.
import { matriarchClip } from '../data/calamity-matriarch.ts';
import { ARENA } from './arena.ts';
import type { Matriarch } from './matriarch.ts';
import { HATCH, NEST, nestSpot } from './nest.ts';

const BROOD = matriarchClip('Brood').seconds;
/** Seconds into the round of her groping at `now`; the turf over her answers it. */
export const broodAt = (now: number): number => Math.max(0, now - NEST.laid) % BROOD;

export function climbOut(m: Matriarch): void {
  [m.x, m.z] = nestSpot(HATCH + (matriarchClip('Birth').leap ?? 0), 0);
  [m.px, m.pz] = [m.x, m.z];
  if (NEST.state === 'out') {
    m.begin('Birth');
    return;
  }
  m.stand('Brood');
  m.t = broodAt(ARENA.time);
}
