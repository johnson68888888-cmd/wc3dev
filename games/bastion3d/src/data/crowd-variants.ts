// Shared near-model ordering for the battlefield and the selection portrait.
import { ZRANK, ZTYPE } from './zombies.ts';

/** Common variants per type. */
export const ZVAR_COMMON = [2, 1, 1] as const;
/** Variant of each type per Z.rank (data/zombies.ts ZRANK: none, elite, champion, leader, bloat, ram); -1
 *  or absent: a common one. */
export const ZVAR_RANK: readonly (readonly number[])[] = [
  [-1, -1, -1, 2, 3, 4, -1, -1, 5, 6],
  [-1, 1, -1, -1],
  [-1, -1, 2, 1, -1, -1, -1, 3],
];

export const CROWD_LOOKS = [
  ['walker', 'coat', 'leader', 'bloat', 'ram', 'spitter', 'witch'],
  ['runner', 'elite'],
  ['fat', 'leader', 'champion', 'breaker'],
] as const;

export function crowdVariant(type: number, rank: number, roll: number): number {
  const named = ZVAR_RANK[type][rank] ?? -1;
  return named >= 0 ? named : ZVAR_COMMON[type] > 1 && roll > 0.5 ? 1 : 0;
}

type FoeModel = (typeof CROWD_LOOKS)[number][number] | 'king' | 'father';
export function foeModel(type: number, rank: number, roll: number): FoeModel {
  if (type === ZTYPE.boss) return 'king';
  if (rank === ZRANK.father) return 'father';
  return CROWD_LOOKS[type][crowdVariant(type, rank, roll)];
}
