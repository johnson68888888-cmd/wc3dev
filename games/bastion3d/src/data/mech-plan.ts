// How the deputy spends on the sky forge's machines: current first, then guns in this order over and over, and the
// great machines once each when the treasury allows. Numbers include works still rising.
import type { MechKey } from './sky-grid.ts';

export const MECH_PLAN = {
  /** Ordinary towers that must stand first. */
  towers: 4,
  /** Machine towers by horde tier, and one more every `grow` waves. */
  guns: [4, 5, 6, 8, 10],
  grow: 3,
  /** Thinks between two orders. */
  interval: 3,
  /** Current kept over after a new machine. */
  spare: 4,
  /** Spots tried a think, metres from the command centre and the turn (rad) between two. */
  looks: 14,
  rings: [12, 16, 20, 24, 28],
  sweep: 2.4,
  plants: ['storm-reactor', 'steam-plant'],
  line: ['storm-gun', 'chain-spire', 'mech-cannon', 'rocket-rack', 'thunder-spire', 'rain-battery', 'sabot-gun'],
  /** Bought once each, in this order, when this many machine towers stand. */
  works: [
    [2, 'repair-station'],
    [3, 'aegis-spire'],
    [4, 'dragon-wrath'],
    [5, 'overloader'],
    [6, 'siege-launcher'],
  ],
  /** Machine towers that fired in the last `heat` seconds round an overloader before it is worth a rush. */
  rush: 2,
  heat: 4,
} as const satisfies {
  plants: readonly MechKey[];
  line: readonly MechKey[];
  works: readonly (readonly [number, MechKey])[];
  [k: string]: unknown;
};
