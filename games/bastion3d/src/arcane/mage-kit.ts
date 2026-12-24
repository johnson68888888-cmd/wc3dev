// What the court's fighters share: how they are drilled, whose double one is, and where a great move is worth it.
import type { FactionId } from '../data/factions.ts';
import { type Foe, foesNear } from '../units/foes.ts';

export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds before the end of a change at which the seam between two forms starts to climb. */
const SEAM = 0.75;
/** How far over her feet the seam is with `left` seconds of the change to go, on one `tall` metres high who has
 *  risen; none before it starts. */
export const seamUp = (left: number, tall: number): number | undefined =>
  left > SEAM ? undefined : 1 + (tall + 3.8) * (1 - left / SEAM);
export const atEase = (clip: string): boolean => clip === 'Idle' || clip === 'Walk';
/** What a lab has it practise: `move<k>` is its k-th move again and again. */
export type MageDrill = 'free' | 'idle' | 'walk' | 'hurt' | 'fall' | 'turn' | `move${number}`;
/** A double or a called shape: whose, and how strong; gone at `until`. */
export interface Ghost {
  readonly of: number;
  readonly share: number;
  readonly from: number;
  readonly until: number;
}
/** The heart of the thickest crowd within `reach` of `o`: a great move is not spent on whoever stands in front. */
export function thickest(
  o: { readonly f: FactionId; readonly x: number; readonly z: number },
  q: Foe,
  reach: number,
): { x: number; z: number } {
  const all = foesNear(o.f, o.x, o.z, reach).slice(0, 80);
  let best = { x: q.x, z: q.z, n: 0 };
  for (const p of all) {
    const own = all.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) < 5);
    if (own.length <= best.n) continue;
    const mid = (key: 'x' | 'z') => own.reduce((sum, e) => sum + e[key], 0) / own.length;
    best = { x: mid('x'), z: mid('z'), n: own.length };
  }
  return best;
}
