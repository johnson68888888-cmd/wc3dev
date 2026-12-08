// Trials: harder games unlocked by winning, one level at a time. Balance changes go here.

/** Trial k (1 to max): zombie hp × (1 + hp × k), shards × (1 + shards × k), drops' item level + k up to lvCap.
 *  A win on at least `fromDiff` difficulty at the highest trial unlocked unlocks the next. */
export const TRIALS = { max: 10, hp: 0.15, shards: 0.2, lvCap: 12, fromDiff: 1 } as const;
