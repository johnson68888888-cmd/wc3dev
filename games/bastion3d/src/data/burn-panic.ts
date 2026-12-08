// Burning zombies panic: their steer heading is jittered, re-rolled every `period` s (zombie-step.ts panic).
/** period: s between new jitters; maxTurn: heading turn (rad) is within ±maxTurn; spdMul: walking speed factor. */
export const BURN_PANIC = {
  period: 0.6,
  maxTurn: 1.6,
  spdMul: 1.25,
} as const;
