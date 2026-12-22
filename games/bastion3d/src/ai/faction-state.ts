// Per-faction AI state in G (saved, hashed): the brain's memory, what the faction's own commands touched this step
// (an AI of that faction leaves it alone), the build deputy's settings and intents (player faction only) and the
// horde commander's knowledge and squads (horde faction, when on).

import { CITY, DEPUTY, type DeputyLevel, type DeputyStyle, type ReturnTime } from '../data/ai.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { FACTION, FACTION_COUNT } from '../data/factions.ts';
import type { MutationKey } from '../data/mutations.ts';
import type { GameRules } from '../data/rules.ts';
import type { BuildingId, SoldierId } from '../sim/ids.ts';
import { SQUADS } from '../zombies/squads.ts';
import type { ArmyState } from './army-state.ts';
import { type BrainMemory, freshMemory } from './brain.ts';
import { newIndustry } from './horde-industry-state.ts';

/** A building that fell (not demolished) while the deputy was on, to rebuild in place; `t`: when it fell. */
interface Ruin {
  id: BuildingId;
  t: number;
}

/** The build deputy (design/faction-ai.md 6.1): switched by the player's `deputy` command. */
export interface Deputy {
  army: ArmyState | null;
  fullSteps: number;
  on: boolean;
  style: DeputyStyle;
  level: DeputyLevel;
  reserve: number;
  plans: { key: BuildingKey; x: number; z: number }[];
  reviewing: boolean;
  /** Sampling phase and last publicly announced wave directions. */
  cursor: number;
  sides: number;
  /** the city plan phase it works on (data/city-plan.ts), set each L3+ think */
  stage: number;
  /** index into DEPUTY.keeps: the reserve it never spends below */
  keep: number;
  ruins: Ruin[];
  scope: 'buildings' | 'all';
  delay: ReturnTime;
  announced: boolean;
  /** Only player takeovers. A negative slot denotes a building, a negative since means still busy. */
  held: { id: BuildingId | SoldierId; slot: number; since: number; repairOnly: boolean }[];
}

/** Buildings and cells a faction's own (non-AI) commands touched before step `step` + 1. */
interface Touch {
  step: number;
  ids: number[];
  cells: number[];
}

/** A commander's squad (design/faction-ai.md 6.3): its side, whether it still holds at its rally line (flow
 *  distance to the player's buildings) and when its last zombie spawned (-1: none yet). */
interface Squad {
  /** Nest squads: rally is a cell, t is the first spawn time. */
  nest?: BuildingId;
  side: number;
  hold: boolean;
  rally: number;
  t: number;
}

/** The horde commander: what its zombies saw, the sides picked for the wave being planned, its squads. */
export interface Horde {
  /** per building id: 1 once a horde zombie saw it ('fair' sight) */
  industry: ReturnType<typeof newIndustry>;
  seen: number[];
  /** the last wave's main side (-1: none yet) */
  last: number;
  /** the sides picked for the wave being planned, best first */
  picks: number[];
  summon: boolean;
  prepared: number;
  /** slot k: zombies with Z.sq = k + 1 */
  sq: Squad[];
  /** per side (DIRS4): the most enemy soldier damage per second its zombies saw there, fading (horde-sense.ts) */
  army: number[];
  /** the whole faction: it also raises nests, towers and pools (design/horde-buildings.md) */
  full: boolean;
  /** the rot lane out to a new nest's spot, or null */
  lane: Lane | null;
  mutations: MutationKey[];
  research: { pool: BuildingId; key: MutationKey; end: number }[];
  /** the plan phase reached (data/horde-plan.ts), only forward */
  stage: number;
}

/** A rot lane (design/horde-buildings.md 5): from nest `src` toward (x, z), `len` of its `d` m grown. */
export interface Lane {
  src: number;
  x: number;
  z: number;
  len: number;
  d: number;
}

export interface HeroPilot extends BrainMemory {
  on: boolean;
  choose: boolean;
  retreat: boolean;
  /** Index of the camp being attacked, -1 at home. */
  camp: number;
}

export interface FactionState {
  pilot: HeroPilot | null;
  mem: BrainMemory;
  touch: Touch;
  deputy: Deputy | null;
  horde: Horde | null;
}

const freshDeputy = (): Deputy => ({
  army: null,
  fullSteps: 0,
  on: false,
  style: 'balanced',
  level: 1,
  reserve: CITY.reserve,
  plans: [],
  reviewing: false,
  cursor: 0,
  sides: 0,
  stage: 0,
  keep: DEPUTY.keepDefault,
  ruins: [],
  scope: 'buildings',
  delay: 'default',
  announced: false,
  held: [],
});

/** A commander that has seen nothing yet, its squads all walking. */
export const freshHorde = (full = false): Horde => ({
  industry: newIndustry(),
  seen: [],
  last: -1,
  picks: [],
  summon: false,
  prepared: 0,
  sq: Array.from({ length: SQUADS }, () => ({ side: 0, hold: false, rally: -1, t: -1 })),
  army: [0, 0, 0, 0],
  full,
  lane: null,
  mutations: [],
  research: [],
  stage: 0,
});

/** Whether the commander sends the horde in a game with these rules and difficulty (else fixed waves). */
const hordeOn = (r: GameRules, diff: number): boolean => r.horde === 'commander' || hordeFullOn(r, diff);
/** Whether the horde also raises its nests (design/horde-buildings.md): the whole faction. */
export const hordeFullOn = (r: GameRules, diff: number): boolean =>
  r.horde === 'full' || (r.horde === 'auto' && diff > 0);

export function freshFactions(rules: GameRules, diff: number): FactionState[] {
  return Array.from({ length: FACTION_COUNT }, (_, f) => ({
    pilot: f === FACTION.player ? { ...freshMemory(), on: false, choose: true, retreat: false, camp: -1 } : null,
    mem: freshMemory(),
    touch: { step: -1, ids: [], cells: [] },
    deputy: f === FACTION.player ? freshDeputy() : null,
    horde: f === FACTION.horde && hordeOn(rules, diff) ? freshHorde(hordeFullOn(rules, diff)) : null,
  }));
}
