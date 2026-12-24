// Puts a calamity into a match: its own metres are the world's over its scale, about the middle of the map, so that all
// of one scale share one space.
import type { CalamityId } from '../data/calamity.ts';
import { NATURES } from '../data/calamity-natures.ts';
import type { Calamity } from './calamity.ts';
import { as } from './hand.ts';
import { type Lens, ownX, ownZ } from './lens.ts';
import { HUNTERS } from './roll.ts';
import { ROSTER } from './roster.ts';

const lenses = new Map<number, Lens>();
export function matchLens(k: number): Lens {
  const lens = lenses.get(k) ?? { k, x: 0, z: 0 };
  lenses.set(k, lens);
  return lens;
}
/** `form` at the world point (x, z), fighting for faction `f`; `might` multiplies every wound it deals. */
export function bring(form: CalamityId, x: number, z: number, yaw: number, f: number, might = 1): Calamity {
  const lens = matchLens(NATURES[form].scale);
  const m = as({ who: 0, f, might, lens }, () => new ROSTER[form](ownX(x), ownZ(z), yaw));
  HUNTERS.push(m);
  return m;
}
