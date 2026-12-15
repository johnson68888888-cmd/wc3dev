// The horde commander's state in G (ai/faction-state.ts Horde) and its row for the game's difficulty.

import { HORDE_DIFF } from '../data/ai.ts';
import { FACTION } from '../data/factions.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { G } from '../sim/game-state.ts';
import type { Horde } from './faction-state.ts';

/** The commander, or null when fixed waves are on. */
export const horde = (): Horde | null => G.factions[FACTION.horde].horde;

/** The commander's row for the game's difficulty (the hardest at or below G.diff). */
export function hordeRow(): (typeof HORDE_DIFF)[number] {
  let k = 0;
  for (let d = 0; d < DIFFICULTIES.length; d++) if (DIFFICULTIES[d].v <= G.diff) k = d;
  return HORDE_DIFF[Math.min(k, HORDE_DIFF.length - 1)];
}
