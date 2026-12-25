// Held landmarks that quicken the hero.
import { STELE_CUT } from '../data/court-wild.ts';
import { G } from '../sim/game-state.ts';
import { domainBoon } from './domain-won.ts';
import { LAYER } from './layer-gen.ts';

/** What the held steles leave of a hero skill's cooldown. */
export function steleShare(): number {
  let share = 1 - domainBoon('arcane');
  const sites = LAYER.doc?.sites ?? [];
  for (let k = 0; k < sites.length; k++) if (sites[k].kind === 'stele' && G.scn.own[k]) share -= STELE_CUT;
  return share;
}
