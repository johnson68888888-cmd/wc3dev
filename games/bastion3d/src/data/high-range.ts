// High-ground range numbers (rules in ../high-range.ts); the height thresholds are HIGH_GROUND.diff (data/damage.ts).

/** Range factor at full height difference: ×(1 + bonus) from high to low ground, ×(1 − penalty) the other way. */
export const HIGH_RANGE = { bonus: 0.3, penalty: 0.2 } as const;
