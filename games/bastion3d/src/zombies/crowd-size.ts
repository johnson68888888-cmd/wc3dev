// Far instances per variant in each of the three low-detail crowds.
import { ZOMBIE_VIEW } from '../data/view.ts';
import { ZVAR_COMMON } from './crowd-models.ts';
import { MAXZ } from './zombies.ts';

export function farCapacity(t: number, variant: number): number {
  const rare = ZOMBIE_VIEW.ranked[t][variant - ZVAR_COMMON[t]];
  if (rare !== undefined) return rare;
  return t === 0 ? MAXZ : ZOMBIE_VIEW.far[t - 1];
}

/** If one LOD fills, keep the variant at another LOD before falling back to the common look. */
export function spareCrowd<T extends { n: number; max: number }>(pick: T, lo: T, mid: T, far: T, common: T): T {
  if (pick.n < pick.max) return pick;
  if (far.n < far.max) return far;
  if (mid.n < mid.max) return mid;
  if (lo.n < lo.max) return lo;
  return common;
}
