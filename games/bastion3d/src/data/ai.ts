// AI brains (design/faction-ai.md 4, 6.1): think period and the build deputy's thresholds, reserves and scoring.

import type { Consideration } from '../ai/utility.ts';

/** The deputy's inputs per candidate, each 0..1 (index into a candidate's input row). */
export const DEPUTY_IN = { need: 0, value: 1, cheap: 2 } as const;

/** How the deputy weighs one kind of action: base priority and its considerations. */
export interface ActionWeights {
  readonly base: number;
  readonly cons: readonly Consideration[];
}

export const DEPUTY = {
  /** s of sim time between thinks */
  think: 1,
  /** most actions started per think */
  acts: 1,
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
  keepDefault: 1,
} as const;

/** Deputy styles: weights per action (L2 / L3 add actions and styles here). */
export const DEPUTY_STYLE = {
  balanced: {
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
  },
} as const satisfies Record<string, Record<'repair' | 'rebuild' | 'house', ActionWeights>>;
export type DeputyStyle = keyof typeof DEPUTY_STYLE;
