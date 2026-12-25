// The great neutral halls of every map and who sleeps at their doors: the sunken court's (court-wild.ts), the sky
// forge's (sky-wild.ts) and the arcane court's (arcane-wild.ts). Whatever holds for any of them asks here; only their
// own houses tell them apart.

import {
  ARCANE_KEY,
  ARCANE_LORD,
  ARCANE_POSTS,
  ARCANE_RANK,
  ARCANE_STATS,
  ARCANE_ZRANK,
  type ArcaneGuard,
  type ArcaneSite,
} from './arcane-wild.ts';
import { FIEND_KEY, FIEND_RANK, FIEND_STATS, FIEND_ZRANK, type FiendId } from './calamity-wild.ts';
import {
  COURT_KEY,
  COURT_POSTS,
  COURT_RANK,
  COURT_STATS,
  COURT_ZRANK,
  type CourtId,
  type CourtSite,
  type CourtStats,
  EMPRESS,
  type HallPost,
} from './court-wild.ts';
import type { UnitId } from './sky-units.ts';
import { SKY_EMPEROR, SKY_KEY, SKY_POSTS, SKY_RANK, SKY_STATS, SKY_ZRANK, type SkySite } from './sky-wild.ts';

export type HallGuard = CourtId | UnitId | ArcaneGuard;
/** The calamities have no hall, but bodies of the same kind: rows whose owner fights by his own rules. */
export type GuardId = HallGuard | FiendId;
export type HallSite = CourtSite | SkySite | ArcaneSite;
export const GUARD_STATS: Readonly<Record<GuardId, CourtStats>> = {
  ...COURT_STATS,
  ...SKY_STATS,
  ...ARCANE_STATS,
  ...FIEND_STATS,
};
export const GUARD_IDS = Object.keys(GUARD_STATS) as GuardId[];
export const GUARD_RANK: Readonly<Record<GuardId, number>> = {
  ...COURT_RANK,
  ...SKY_RANK,
  ...FIEND_RANK,
  ...ARCANE_RANK,
};
/** The army's name for each of them, and that of its portrait and icon. */
export const GUARD_KEY = { ...COURT_KEY, ...SKY_KEY, ...FIEND_KEY, ...ARCANE_KEY } as const;
/** The same ranks by the names zombies.ts gives them. */
export const GUARD_ZRANK = { ...COURT_ZRANK, ...SKY_ZRANK, ...FIEND_ZRANK, ...ARCANE_ZRANK } as const;
/** Whole from the first rank on: a hole or an index past its end is a slow lookup. */
const byRank: (GuardId | undefined)[] = Array.from(
  { length: 1 + Math.max(...Object.values(GUARD_RANK)) },
  () => undefined,
);
for (const id of GUARD_IDS) byRank[GUARD_RANK[id]] = id;
/** Which guard of a hall a zombie row of this rank is. */
export const guardOf = (rank: number): GuardId | undefined => byRank[rank];
export function guardRow(rank: number): CourtStats | undefined {
  const id = byRank[rank];
  return id && GUARD_STATS[id];
}

export const HALL_POSTS: Readonly<Record<HallSite, HallPost>> = { ...COURT_POSTS, ...SKY_POSTS, ...ARCANE_POSTS };
export const isHallSite = (key: string | undefined): key is HallSite => !!key && Object.hasOwn(HALL_POSTS, key);
const LORDLY: Partial<Record<HallSite, string>> = {
  'court-palace': EMPRESS,
  'sky-palace': SKY_EMPEROR,
  'arcane-palace': ARCANE_LORD,
};
/** Id of the camp that sleeps before a hall. */
export const hallCamp = (site: HallSite): string => LORDLY[site] ?? `guard-${site}`;
