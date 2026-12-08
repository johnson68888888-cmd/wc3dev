// Gear sets in play (data/sets.ts): how many distinct pieces of a set the hero carries. No DOM.
import type { SetKey } from './data/sets.ts';
import { G } from './game-state.ts';

/** Distinct pieces of set k the hero carries (alive or not). A plain loop: called per hit, allocates nothing. */
export function setPieces(k: SetKey): number {
  const items = G.hero.items;
  let mask = 0;
  for (let s = 0; s < items.length; s++) {
    const it = items[s];
    if (typeof it === 'object' && it?.set === k) mask |= 1 << (it.piece ?? 0);
  }
  return (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
}

/** Distinct pieces of set k while the hero lives (0 while it is down): for bonuses beyond its own stats. */
export const setLive = (k: SetKey): number => (G.hero.slot >= 0 ? setPieces(k) : 0);
