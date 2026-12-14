// Control group health: living soldiers and buildings of a Selection as one hp fraction.
import type { Selection } from '../input/selection.ts';

/** Below this fraction a group counts as low (the bar turns red). */
export const GROUP_LOW = 0.4;

/** Summed hp over summed max hp of the living members; 0 for an empty or dead group. */
export function groupHp(g: Selection): { frac: number; low: boolean } {
  let hp = 0;
  let max = 0;
  for (const s of g.units) {
    if (!s.alive) continue;
    hp += Math.max(0, s.hp);
    max += s.def.hp;
  }
  for (const b of g.bs) {
    if (!b.alive) continue;
    hp += Math.max(0, b.hp);
    max += b.mhp;
  }
  const frac = max > 0 ? Math.min(1, hp / max) : 0;
  return { frac, low: frac < GROUP_LOW };
}
