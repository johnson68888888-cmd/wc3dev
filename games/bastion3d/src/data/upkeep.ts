// Army upkeep: gold income per economy tick shrinks as the army grows (wood is unaffected). Balance changes go here.

/** Up to `free` soldiers (hero excluded) pay full income; from then on the last tier whose `over` the army exceeds
 *  sets the gold factor, so the final tier is the floor. Tiers ascend by `over`. */
export const UPKEEP = {
  free: 12,
  tiers: [
    { over: 12, factor: 0.85 },
    { over: 24, factor: 0.7 },
  ],
} as const satisfies { free: number; tiers: readonly { over: number; factor: number }[] };

/** Gold income multiplier for an army of `size` soldiers. */
export function upkeepFactor(size: number): number {
  let f = 1;
  for (const t of UPKEEP.tiers) if (size > t.over) f = t.factor;
  return f;
}

/** Gold paid per economy tick for gross income `inc` and an army of `size` soldiers. */
export function upkeepGold(inc: number, size: number): number {
  return Math.round(inc * upkeepFactor(size));
}
