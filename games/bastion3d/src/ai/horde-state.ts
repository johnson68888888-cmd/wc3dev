// The horde commander's state in G (ai/faction-state.ts Horde) and its row for the game's difficulty.

import { HORDE_DIFF } from '../data/ai.ts';
import { FACTION } from '../data/factions.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { G } from '../sim/game-state.ts';
import type { Horde } from './faction-state.ts';

/** The faction the horde commander leads (its commands and squads). */
export const HORDE_F = FACTION.horde;
/** The commander, or null when fixed waves are on. */
export const horde = (): Horde | null => G.factions[HORDE_F].horde;

/** The whole horde faction is on: it raises nests, towers and pools (design/horde-buildings.md). */
export const hordeFull = (): boolean => G.factions[HORDE_F].horde?.full === true;

/** The commander's row for the game's difficulty (the hardest at or below G.diff). */
export function hordeTier(): number {
  let k = 0;
  for (let d = 0; d < DIFFICULTIES.length; d++) if (DIFFICULTIES[d].v <= G.diff) k = d;
  return Math.min(k, HORDE_DIFF.length - 1);
}
export function hordeRow(): (typeof HORDE_DIFF)[number] {
  return HORDE_DIFF[hordeTier()];
}
