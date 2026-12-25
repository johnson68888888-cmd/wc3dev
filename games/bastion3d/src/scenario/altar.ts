// The elemental altar of the arcane court lends whoever holds it stronger magic.
import { ARCANE_BOON } from '../data/arcane-wild.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { LAYER } from './layer-gen.ts';

/** How many times stronger a magic wound by faction `f` is (-1: a blow of our own hand). */
export function altarBoon(f: number): number {
  const sites = LAYER.doc?.sites;
  if (!sites || (f >= 0 && !isAlly(HUMAN, f))) return 1;
  for (let k = 0; k < sites.length; k++)
    if (G.scn.own[k] && sites[k].appearance === 'arcane-altar') return ARCANE_BOON.altar;
  return 1;
}
