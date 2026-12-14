// Per-faction AI state in G (saved, hashed): the brain's memory, what the faction's own commands touched this step
// (an AI of that faction leaves it alone), and the build deputy's settings and intents (player faction only).

import { DEPUTY, type DeputyStyle } from '../data/ai.ts';
import { FACTION, FACTION_COUNT } from '../data/factions.ts';
import type { BuildingId } from '../sim/ids.ts';
import { type BrainMemory, freshMemory } from './brain.ts';

/** A building that fell (not demolished) while the deputy was on, to rebuild in place; `t`: when it fell. */
interface Ruin {
  id: BuildingId;
  t: number;
}

/** The build deputy (design/faction-ai.md 6.1): switched by the player's `deputy` command. */
export interface Deputy {
  on: boolean;
  style: DeputyStyle;
  /** index into DEPUTY.keeps: the reserve it never spends below */
  keep: number;
  ruins: Ruin[];
}

/** Buildings and cells a faction's own (non-AI) commands touched before step `step` + 1. */
interface Touch {
  step: number;
  ids: number[];
  cells: number[];
}

export interface FactionState {
  mem: BrainMemory;
  touch: Touch;
  deputy: Deputy | null;
}

const freshDeputy = (): Deputy => ({ on: false, style: 'balanced', keep: DEPUTY.keepDefault, ruins: [] });

export function freshFactions(): FactionState[] {
  return Array.from({ length: FACTION_COUNT }, (_, f) => ({
    mem: freshMemory(),
    touch: { step: -1, ids: [], cells: [] },
    deputy: f === FACTION.player ? freshDeputy() : null,
  }));
}
