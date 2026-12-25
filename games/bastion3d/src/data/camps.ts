// Neutral camps: guarded clearings out on the map where the hero earns xp, gold and items. Balance changes go here.

import { t } from '../i18n/t.ts';
import { fieldModel, type Wildlife } from './frontier.ts';
import { HALL_POSTS, type HallSite } from './hall-posts.ts';
import { ZTYPE } from './zombies.ts';

/** Zombie type id (data/zombies.ts ZTYPE). */
type ZT = (typeof ZTYPE)[keyof typeof ZTYPE];

export interface CampTier {
  name: string;
  /** a camp whose centre lies within share `upTo` of the camp band (CAMPS.near m from the command centre out to the
   *  farthest camp spot) gets this tier (the first that fits) */
  upTo: number;
  guards: readonly ZT[];
  leader: ZT;
  /** guards' hp × hpMul, the leader's × leaderHp; hits × pow; the leader drawn × leaderSc */
  hpMul: number;
  leaderHp: number;
  pow: number;
  leaderSc: number;
  /** cleared: gold and xp for the living hero (wherever it is); gear drops from guards and the leader (data/loot.ts) */
  gold: number;
  xp: number;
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
  /** Local return field extends beyond the longest chase to leave room for detours. */
  detour: 12,
  /** Share of the brood mother's blows where the leader is of a walker's rank. */
  young: 0.35,
  /** Random camps regroup at dawn. Repeat clears only pay this share of tier gold. */
  refill: { nights: 2, gold: 0.5 },
  /** a guard hit in the last `t` s chases soldiers up to `r` m from the centre and stays awake at home: shooting
   *  from beyond the leash (sniper 20 m, ballista 21 m, catapult 27 m) never puts the camp back to full health */
  alert: { r: 30, t: 5 },
  tiers: [
    {
      name: t`游荡者营地`,
      upTo: 0.35,
      guards: [W, W, W, R],
      leader: W,
      hpMul: 2,
      leaderHp: 6,
      pow: 1.5,
      leaderSc: 1.45,
      gold: 50,
      xp: 60,
    },
    {
      name: t`腐尸巢穴`,
      upTo: 0.7,
      guards: [W, W, W, R, R],
      leader: F,
      hpMul: 2.5,
      leaderHp: 2.5,
      pow: 1.6,
      leaderSc: 1.3,
      gold: 90,
      xp: 150,
    },
    {
      name: t`尸巫祭坛`,
      upTo: Number.POSITIVE_INFINITY,
      guards: [W, W, R, R, R, F],
      leader: F,
      hpMul: 3,
      leaderHp: 4,
      pow: 1.8,
      leaderSc: 1.5,
      gold: 150,
      xp: 300,
    },
  ],
} as const satisfies {
  tiers: readonly CampTier[];
  [k: string]: unknown;
};

export function campTitle(c?: { wild?: Wildlife; hall?: HallSite; tier: number }): string {
  if (c?.hall) return t`${HALL_POSTS[c.hall].name}守军`;
  if (c?.wild) return c.wild === 'wolf' ? t`狼群` : fieldModel(c.wild).name;
  return CAMPS.tiers[c?.tier ?? 0].name;
}
