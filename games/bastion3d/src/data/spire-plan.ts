// How the deputy spends on the towers of the arcane court: a spring among them first, then the towers in turn, a
// barrier over the town and the high tower once each when the treasury allows. Numbers include works still rising.
import type { SpireKey } from './arcane-spires.ts';

export const SPIRE_PLAN = {
  /** Ordinary towers that must stand first. */
  towers: 4,
  /** Fighting spires by horde tier, and one more every `grow` waves. */
  spires: [2, 3, 4, 5, 6],
  grow: 4,
  /** Thinks between two orders, and which of them is theirs: the machines take another. */
  interval: 3,
  turn: 1,
  line: ['frost-obelisk', 'storm-obelisk', 'ember-obelisk', 'arcane-lance'],
  /** Bought once each, in this order, when this many fighting spires stand. */
  works: [
    [1, 'arcane-well'],
    [3, 'arcane-barrier'],
    [4, 'doom-obelisk'],
  ],
} as const satisfies {
  line: readonly SpireKey[];
  works: readonly (readonly [number, SpireKey])[];
  [k: string]: unknown;
};
