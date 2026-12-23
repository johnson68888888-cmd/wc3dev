// The great neutral halls of every map and who sleeps at their doors: the sunken court's (court-wild.ts) and the sky
// forge's (sky-wild.ts). Whatever holds for any of them asks here; only their own houses tell them apart.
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

export type GuardId = CourtId | UnitId;
export type HallSite = CourtSite | SkySite;
export const GUARD_STATS: Readonly<Record<GuardId, CourtStats>> = { ...COURT_STATS, ...SKY_STATS };
export const GUARD_IDS = Object.keys(GUARD_STATS) as GuardId[];
export const GUARD_RANK: Readonly<Record<GuardId, number>> = { ...COURT_RANK, ...SKY_RANK };
/** The army's name for each of them, and that of its portrait and icon. */
export const GUARD_KEY = { ...COURT_KEY, ...SKY_KEY } as const;
/** The same ranks by the names zombies.ts gives them. */
export const GUARD_ZRANK = { ...COURT_ZRANK, ...SKY_ZRANK } as const;
const byRank: (GuardId | undefined)[] = [];
for (const id of GUARD_IDS) byRank[GUARD_RANK[id]] = id;
/** Which guard of a hall a zombie row of this rank is. */
export const guardOf = (rank: number): GuardId | undefined => byRank[rank];
export function guardRow(rank: number): CourtStats | undefined {
  const id = byRank[rank];
  return id && GUARD_STATS[id];
}

export const HALL_POSTS: Readonly<Record<HallSite, HallPost>> = { ...COURT_POSTS, ...SKY_POSTS };
export const isHallSite = (key: string | undefined): key is HallSite => !!key && Object.hasOwn(HALL_POSTS, key);
const LORDLY: Partial<Record<HallSite, string>> = { 'court-palace': EMPRESS, 'sky-palace': SKY_EMPEROR };
/** Id of the camp that sleeps before a hall. */
export const hallCamp = (site: HallSite): string => LORDLY[site] ?? `guard-${site}`;
