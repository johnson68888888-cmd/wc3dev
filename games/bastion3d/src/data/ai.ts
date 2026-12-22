// AI brains (design/faction-ai.md 4, 6.1, 6.3): the build deputy's thresholds, reserves and scoring; the horde
// commander's sight, rally, feint and split numbers and its rows per difficulty.

import type { Consideration } from '../ai/utility.ts';
import { t } from '../i18n/t.ts';

/** The deputy's inputs per candidate, each 0..1 (index into a candidate's input row). */
export const DEPUTY_IN = { need: 0, value: 1, cheap: 2 } as const;

/** How the deputy weighs one kind of action: base priority and its considerations. */
export interface ActionWeights {
  readonly base: number;
  readonly cons: readonly Consideration[];
}

/** Idle seconds. 'default' uses the unit's own delay, 'never' requires a manual return. */
export const RETURN_TIMES = ['default', 0, 15, 30, 60, 'never'] as const;
export type ReturnTime = (typeof RETURN_TIMES)[number];
export const IDLE_SECONDS = { soldier: 15, hero: 30, building: 15 } as const;

export const DEPUTY = {
  /** s of sim time between thinks */
  think: 1,
  /** most actions started per think, each of a different kind (a wave's repairs must not starve recruiting) */
  acts: 3,
  /** repairs buildings below this share of their hp */
  repairBelow: 0.7,
  /** s a ruin lies before it is rebuilt in place */
  rebuildDelay: 3,
  /** s after which a ruin that still can't be rebuilt is forgotten */
  ruinTtl: 120,
  /** builds a house while free population is below this and a building trains soldiers */
  popSlack: 2,
  /** house spots tried per think around the houses (or the camp) */
  houseTries: 48,
  /** m between rings searched for a house spot, and the farthest ring from the house it starts at */
  houseStep: 3,
  houseReach: 12,
  /** invested gold + wood at which a building counts as fully valuable */
  valueFull: 400,
  /** reserves the deputy never spends below: gold and wood, the player picks one (default: index keepDefault) */
  keeps: [
    { gold: 0, wood: 0 },
    { gold: 100, wood: 50 },
    { gold: 200, wood: 100 },
    { gold: 400, wood: 200 },
  ],
  keepDefault: 0,
} as const;

/** Maintenance weights shared across levels. */
export const MAINTENANCE = {
  repair: {
    base: 1,
    cons: [
      { in: DEPUTY_IN.need, curve: 'linear', w: 0.8 },
      { in: DEPUTY_IN.value, curve: 'linear', w: 0.5 },
      { in: DEPUTY_IN.cheap, curve: 'linear', w: 0.3 },
    ],
  },
  rebuild: {
    base: 0.9,
    cons: [
      { in: DEPUTY_IN.value, curve: 'linear', w: 0.6 },
      { in: DEPUTY_IN.cheap, curve: 'linear', w: 0.3 },
    ],
  },
  house: {
    base: 0.95,
    cons: [
      { in: DEPUTY_IN.need, curve: 'linear', w: 0.5 },
      { in: DEPUTY_IN.cheap, curve: 'linear', w: 0.3 },
    ],
  },
} as const satisfies Record<'repair' | 'rebuild' | 'house', ActionWeights>;

export const DEPUTY_LEVELS = [1, 2, 3, 4] as const;
export type DeputyLevel = (typeof DEPUTY_LEVELS)[number];
export const PRIVATE_GOLD = [0, 150, 200, 250, 300] as const;
/** L2 / L3 siting and development numbers; rings and offsets are m from the command centre. */
export const CITY = {
  reserve: PRIVATE_GOLD[0],
  prepare: 40,
  slice: 48,
  maxPlans: 200,
  gap: 3,
  detour: 4,
  front: 11,
  outer: 16,
  bend: 2,
  plot: 4,
  parcel: 6,
  wallChecks: 8,
  compactChecks: 6,
  watchCycle: 42,
  wallBatch: 3,
  improve: 3,
  // Four rotations and two flanks per parcel. The outermost row belongs to defended suburbs.
  lots: [
    [5, 5],
    [9, 9],
    [13, 8],
    [13, 13],
    [9, 7],
    [18, 5],
    [18, 9],
    [18, 13],
    [18, 17],
  ],
  wallBuffer: 22,
  outerBuffer: 100,
  compactBuffer: 145,
  secondWave: 3,
  castleTowers: 4,
  guardTowers: 6,
  towerCycle: 7,
  routeRadius: 18,
  towerRing: [7, 9, 6, 12],
  economyRing: [6, 10, 13, 16],
  resourceRing: [15, 17, 19, 21, 23],
  offsets: [4, 6, 8, 10, 12],
  wallLength: 6,
  crossfire: 7,
  joinWing: 16,
  gateFlank: 4,
  gateSetback: 3,
  height: 12,
  choke: 3,
  ramp: 4,
  attack: 6,
  gradient: 2,
  coverage: 5,
  probe: 3,
  sector: 8,
  saws: 3,
  sawYield: 8,
  millRing: [15, 13, 17, 11, 19, 21, 23],
  millStride: 3,
  millSpread: 5,
  millSectors: 4,
  millRetry: 4,
  starterHouses: 4,
  alarm: 8,
  houses: 5,
  docks: 2,
  engines: 3,
  firstTowers: 2,
  priority: { plan: 10, repair: 8, city: 2, rebuild: 3, pop: 4, army: 1 },
  budget: 0.2,
} as const;
/** A short forecast for the next round of building and recruitment. Never a spending floor. */
export const CITY_ECON = {
  warmup: 30,
  horizon: 30,
  maxHouses: 16,
  goldBuffer: 180,
  woodBuffer: 80,
  timberCeiling: 320,
  millStep: 1,
} as const;

/** Standing targets per style. */
export const DEPUTY_STYLE = {
  balanced: {
    name: t`均衡守望`,
    keepTowers: 2,
    towers: 8,
    walls: 24,
    soldiers: 16,
    openingTowers: 3,
    barracks: 1,
    recruit: 'ranger',
  },
  turtle: {
    name: t`铁壁塔防`,
    keepTowers: 1,
    towers: 12,
    walls: 48,
    soldiers: 8,
    openingTowers: 5,
    barracks: 1,
    recruit: 'sniper',
  },
  army: {
    name: t`军团推进`,
    keepTowers: 3,
    towers: 5,
    walls: 12,
    soldiers: 32,
    openingTowers: 1,
    barracks: 2,
    recruit: 'ranger',
  },
} as const;
export type DeputyStyle = keyof typeof DEPUTY_STYLE;

/** King tactics. Nearby walls and soldiers in one heading contribute to the same impact. */
export const KING = {
  headings: 16,
  wallHp: 300,
  building: 1,
  soldier: 2,
  slam: 3,
  charge: 1,
  summon: 5,
  nova: 3,
  wake: 2,
} as const;

/** The horde commander's inputs per side candidate, each 0..1. */
export const HORDE_IN = { weak: 0, value: 1, fresh: 2 } as const;

/** The horde commander (design/faction-ai.md 6.3): numbers that hold on every difficulty. */
export const HORDE = {
  /** Original hard threshold used by tactical fixtures. */
  autoFrom: 1.5,
  /** Original nightmare threshold for human field expeditions and the pre-existing Father. */
  fullFrom: 2.2,
  /** m a horde zombie (not a camp guard) spots a player building from; it then stays known ('fair' sight) */
  see: 18,
  /** the enemy army it saw: each think a side keeps `armyKeep` of the fire it remembered (or what it sees now, if
   *  more); a side's weakness counts remembered soldier fire at `armyWeight` of tower fire */
  armyKeep: 0.98,
  armyWeight: 1,
  /** the main side's share when a wave comes from two sides (the second side gets the rest) */
  mainShare: 0.65,
  /** a feint's share of the wave, from this wave on; feint zombies all arrive in the first `feintSpread` of it */
  feintShare: 0.15,
  feintFrom: 2,
  feintSpread: 0.4,
  /** the final wave: each open side gets at least `finalFloor` of it, the rest by side score */
  finalFloor: 0.15,
  /** rally: `margin` m outside the reach of the known guns on the way in, never nearer than `near` m of flow
   *  distance to a building; flow cells walked at most */
  rallyMargin: 4,
  rallyNear: 22,
  rallyWalk: 600,
  /** a holding squad charges when `ready` of its zombies wait at the rally, or `wait` s after its last spawn */
  ready: 0.75,
  wait: 25,
  /** squad slots cycle over this many waves (zombies/squads.ts) */
  waveSlots: 4,
} as const;

/** How the commander weighs a side: the weakest known defence first, then what stands there, then a change. */
export const HORDE_SIDE: ActionWeights = {
  base: 1,
  cons: [
    { in: HORDE_IN.weak, curve: 'linear', w: 0.8 },
    { in: HORDE_IN.value, curve: 'linear', w: 0.4 },
    { in: HORDE_IN.fresh, curve: 'linear', w: 0.3 },
  ],
};
/** Charging is always worth it once a squad is ready. */
export const HORDE_CHARGE: ActionWeights = { base: 1, cons: [] };

/** Inputs of the horde's building actions (ai/horde-raise.ts): essence on hand over the cost, and how pressed. */
export const RAISE_IN = { rich: 0, need: 1 } as const;
/** The horde's building actions (design/horde-buildings.md 5): towers when a nest is pressed, a pool, a new nest's
 *  lane when essence piles up, and rooting the nest once the lane reached its spot. */
export const HORDE_RAISE = {
  spike: { base: 0.9, cons: [{ in: RAISE_IN.need, curve: 'linear', w: 0.6 }] },
  pool: { base: 0.6, cons: [{ in: RAISE_IN.rich, curve: 'linear', w: 0.3 }] },
  lane: { base: 0.5, cons: [{ in: RAISE_IN.rich, curve: 'linear', w: 0.5 }] },
  root: { base: 1, cons: [] },
} as const satisfies Record<'spike' | 'pool' | 'lane' | 'root', ActionWeights>;

/** Mutation utility: a lane gets first claim on a new nest. A small sample dilutes the pierce share.
 *  Walls, sources of fire and soldiers saturate at the counts below. */
export const HORDE_MUTATE = {
  base: 0.3,
  cons: [{ in: RAISE_IN.need, curve: 'linear', w: 1 }],
  sample: 4,
  defenses: 12,
  fire: 4,
  army: 24,
  armyWeight: 0.75,
} as const;

/** One row per difficulty (design/faction-ai.md 4.6): think period s, score noise, feint chance. */
interface HordeRow {
  readonly think: number;
  readonly jitter: number;
  readonly feint: number;
}

/** Ordered by the five campaign difficulties. */
export const HORDE_DIFF: readonly HordeRow[] = [
  { think: 3, jitter: 0.4, feint: 0.2 },
  { think: 2.5, jitter: 0.3, feint: 0.35 },
  { think: 2, jitter: 0.15, feint: 0.5 },
  { think: 2, jitter: 0.1, feint: 0.6 },
  { think: 1.8, jitter: 0.08, feint: 0.65 },
];
