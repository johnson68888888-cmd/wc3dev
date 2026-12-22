// Whether the iron guard's ring of shields stands, and how far it reaches (rules: shield-wall.ts).
import { SHIELD_RING } from '../data/shield-ring.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';

type Ring = 'bulwark' | 'unbowed';
/** The skill whose shields stand now. */
export const ringUp = (): Ring | null => (G.hero.st.unbowed > 0 ? 'unbowed' : G.hero.st.bulwark > 0 ? 'bulwark' : null);

/** Metres from soldier `s` to the ring of shields round it; 0 for everyone but the hero while his stands. */
export function ringOf(s: Soldier): number {
  const ring = s.def.hero ? ringUp() : null;
  return ring ? SHIELD_RING[ring].out : 0;
}

/** [0, metres]: what the ring adds to the hero's own reach, so that he strikes over the rim instead of walking after
 *  his foes. Read as OVER[hero ? 1 : 0] (a typed array: stat-mods.ts reads it for every soldier). */
export const OVER = new Float64Array(2);
/** Before the soldiers' step. */
export function ringReach(hero: Soldier | undefined): void {
  const ring = hero ? ringOf(hero) : 0;
  OVER[1] = ring && hero ? Math.max(0, ring + SHIELD_RING.over - hero.def.range) : 0;
}
