// Which camp belongs to a field boss, for the minimap, the camp meshes and the kill message.
import { LORD_RANK } from '../data/lords.ts';
import { G } from '../sim/game-state.ts';

/** Rank of the field boss whose camp is G.camps[k]; 0 for an ordinary camp. */
export function campLord(k: number): number {
  if (k === G.furnace?.camp) return LORD_RANK.caldera;
  const hall = G.camps[k]?.hall;
  if (hall === 'court-palace') return LORD_RANK.empress;
  if (hall === 'sky-palace') return LORD_RANK.emperor;
  if (hall === 'arcane-palace') return LORD_RANK.arcane;
  return k === G.stag?.camp ? LORD_RANK.stag : 0;
}
