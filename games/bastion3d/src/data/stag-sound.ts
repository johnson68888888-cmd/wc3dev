// Indexed by STAG_CAST, in that order. The charge is cut by the instant the stag lands or starts running.
import type { Cue } from '@wc3dev/sfx';
import type { BattleClip } from './battle-sound.ts';
import { blowCue, chargeCue } from './cast-sound.ts';
import { STAG_STRIKE } from './stag-beat.ts';

export const STAG_PULL = [
  'cast-stag-warn',
  'cast-stag-bloom-warn',
  'cast-stag-rush-warn',
] as const satisfies readonly BattleClip[];
export const STAG_BLOW = [
  'cast-stag-hit',
  'cast-stag-bloom-hit',
  'cast-stag-rush-hit',
] as const satisfies readonly BattleClip[];
export const STAG_CHARGE = chargeCue('stag');
export const STAG_LAND = blowCue('stag');

/** The lab can seek or pause on a contact. Only play a beat when the clock actually crosses it. */
export function stagBeat(skill: number, age: number, step: number): readonly [BattleClip, Cue] | undefined {
  if (step <= 0 || age <= 0) return;
  const strike = STAG_STRIKE[skill];
  if (age >= strike && age - step < strike) return [STAG_BLOW[skill], STAG_LAND] as const;
  return age <= step ? [STAG_PULL[skill], STAG_CHARGE] : undefined;
}
