// When a boss's cast is heard: rows of [second of the cast, clip], and how a charge and a blow are played.
import type { Cue } from '@wc3dev/sfx';

export type SoundRows<T> = readonly (readonly [at: number, clip: T])[];
/** Quieter while it builds; the release cuts the charge off (one solo group), so the blow lands in the clear. */
export const chargeCue = (solo: string): Cue => ({ gap: 200, tier: 2, vol: 0.85, jitter: 0, solo });
export const blowCue = (solo: string): Cue => ({
  gap: 200,
  tier: 2,
  vol: 1,
  jitter: 0.03,
  solo,
  ringOut: true,
  duck: [0.45, 1.4],
});

/** A clip whose second passed longer ago than this is left out: the caster came into view in the middle of it. */
const LATE = 0.25;

/** Closely spaced hits can cross in one frame. Play the snap as well as the first cut.
 * The initial beat is heard on the first frame with a positive age, even after a pause on zero. */
export function playContacts<T>(
  rows: SoundRows<T> | undefined,
  from: number,
  to: number,
  fire: (cue: T) => void,
): void {
  if (!rows || to <= 0 || to <= from) return;
  for (const [at, cue] of rows) {
    if ((from < at || (at === 0 && from === 0)) && at <= to && to - at < LATE) fire(cue);
  }
}

/** The clip that starts between two ages (s) of a cast, the newest if several do. */
export function clipDue<T>(rows: SoundRows<T>, from: number, to: number): T | undefined {
  return rows.findLast(([at]) => from < at && at <= to && to - at < LATE)?.[1];
}
