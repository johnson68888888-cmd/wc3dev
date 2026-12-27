// The extra speed is session-only. The simulation clock and replay log never see a speed choice.
import { signal } from '@preact/signals';
import { FULL_SPEEDS, GAME_SPEEDS, WATCH } from '../data/settings.ts';

export const speedFlash = signal(0);

export function stepSpeed(speed: number, dir: 1 | -1, full = false): number {
  const list: readonly number[] = full ? FULL_SPEEDS : GAME_SPEEDS;
  const i = (FULL_SPEEDS as readonly number[]).indexOf(speed);
  return list[Math.min(list.length - 1, Math.max(0, i + dir))] ?? 1;
}

export function limitSpeed(speed: number, full: boolean, ms = 0, progress = 1): number {
  if (speed !== WATCH.fast) return speed;
  if (!full) return WATCH.normal;
  if (ms <= WATCH.frameMs && progress >= WATCH.minProgress) return speed;
  speedFlash.value++;
  return WATCH.normal;
}
