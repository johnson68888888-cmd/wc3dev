// High-ground range: a shooter above its target reaches farther, below it shorter. Pure, derived per shot.
import { HIGH_GROUND } from './data/damage.ts';
import { HIGH_RANGE } from './data/high-range.ts';

/** Largest range factor: scans query this radius, then keep each target by its exact reach. */
export const MAX_RANGE_MUL = 1 + HIGH_RANGE.bonus;

/** Range factor of a shooter `dy` m above its target's ground (negative: below); linear, capped at ±HIGH_GROUND.diff. */
export function rangeMul(dy: number): number {
  const t = Math.max(-1, Math.min(1, dy / HIGH_GROUND.diff));
  return 1 + (t > 0 ? t * HIGH_RANGE.bonus : t * HIGH_RANGE.penalty);
}
