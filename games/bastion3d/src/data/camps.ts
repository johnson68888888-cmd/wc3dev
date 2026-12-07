// Neutral camps: guarded clearings out on the map where the hero earns xp, gold and items. Balance changes go here.
import type { ItemKey } from './items.ts';
import { ZTYPE } from './zombies.ts';

/** Zombie type id (data/zombies.ts ZTYPE). */
type ZT = (typeof ZTYPE)[keyof typeof ZTYPE];

export interface CampTier {
  name: string;
  /** a camp whose centre lies within `upTo` m of the command centre gets this tier (the first that fits) */
  upTo: number;
  guards: readonly ZT[];
  leader: ZT;
  /** guards' hp × hpMul, the leader's × leaderHp; hits × pow; the leader drawn × leaderSc */
  hpMul: number;
  leaderHp: number;
  pow: number;
  leaderSc: number;
  /** cleared: gold, xp for the living hero (wherever it is), and one item from `loot` dropped at the centre */
  gold: number;
  xp: number;
  loot: readonly ItemKey[];
}

const { walker: W, runner: R, fat: F } = ZTYPE;

export const CAMPS = {
  /** camps on a BASE_SIZE map, scaled by the ring's area on others (like DORMANT groups) */
  count: 7,
  /** centres `near` m from the camp up to `edge` m in from the map edge, `spacing` m apart */
  near: 50,
  edge: 12,
  spacing: 34,
  tries: 600,
  /** guards stand within `radius` m of the centre; sleeping groups keep `clear` m away */
  radius: 2.4,
  clear: 14,
  /** guards chase soldiers within `leash` m of the centre; with none there they walk back and, within `home` m,
   *  fall asleep again at full health */
  leash: 16,
  home: 3,
  /** the hero picks up a dropped item within pickR m when it has a free slot */
  pickR: 2.2,
  tiers: [
    {
      name: '游荡者营地',
      upTo: 85,
      guards: [W, W, W, R],
      leader: W,
      hpMul: 2,
      leaderHp: 6,
      pow: 1.5,
      leaderSc: 1.45,
      gold: 50,
      xp: 60,
      loot: ['potion', 'boots', 'sword'],
    },
    {
      name: '腐尸巢穴',
      upTo: 120,
      guards: [W, W, W, R, R],
      leader: F,
      hpMul: 2.5,
      leaderHp: 2.5,
      pow: 1.6,
      leaderSc: 1.3,
      gold: 90,
      xp: 150,
      loot: ['armor', 'scope', 'sword', 'gloves'],
    },
    {
      name: '尸巫祭坛',
      upTo: Number.POSITIVE_INFINITY,
      guards: [W, W, R, R, R, F],
      leader: F,
      hpMul: 3,
      leaderHp: 4,
      pow: 1.8,
      leaderSc: 1.5,
      gold: 150,
      xp: 300,
      loot: ['gloves', 'armor', 'scope'],
    },
  ],
} as const satisfies {
  tiers: readonly CampTier[];
  [k: string]: unknown;
};
