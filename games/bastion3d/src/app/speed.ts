// Game speed steps: the next / previous entry of GAME_SPEEDS, clamped at both ends.
import { GAME_SPEEDS } from '../data/settings.ts';

/** The speed one step up (`dir` 1) or down (-1) from `speed`. */
export function stepSpeed(speed: number, dir: 1 | -1): number {
  const i = (GAME_SPEEDS as readonly number[]).indexOf(speed);
  return GAME_SPEEDS[Math.min(GAME_SPEEDS.length - 1, Math.max(0, i + dir))] ?? 1;
}
