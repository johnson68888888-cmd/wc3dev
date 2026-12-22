// What the mountain lord's casts sound like: which clip starts at which second of the cast, and how it is played.
import type { Cue } from '@wc3dev/sfx';
import { CAST_TIME, landing, RIFT, type Spell } from './caldera.ts';
import { BEAT, CALL } from './caldera-beat.ts';

/** Quieter while it builds; the release cuts the charge off (one solo group), so the blow lands in the clear. */
const charge = { gap: 200, tier: 2, vol: 0.85, jitter: 0, solo: 'lord' } as const;
const blow = { gap: 200, tier: 2, vol: 1, jitter: 0.03, solo: 'lord', duck: [0.45, 1.4] } as const;
export const LORD_CUES = {
  heave: charge,
  rift: blow,
  call: charge,
  plunge: charge,
  stones: blow,
  inhale: charge,
  burst: blow,
  // the debris falls into the tail of the burst instead of cutting it
  drop: { gap: 200, tier: 2, vol: 0.9, jitter: 0.03 },
} as const satisfies Record<string, Cue>;
export type LordClip = keyof typeof LORD_CUES;
export const LORD_CLIPS = Object.keys(LORD_CUES) as LordClip[];

/** Second of the cast, clip. */
export const LORD_SOUND: Record<Spell, readonly (readonly [at: number, clip: LordClip])[]> = {
  Fissure: [
    [0.05, 'heave'],
    [RIFT.start * CAST_TIME.Fissure, 'rift'],
  ],
  Barrage: [
    [CALL.rise, 'call'],
    [CALL.press, 'plunge'],
    [landing(0) * CAST_TIME.Barrage, 'stones'],
  ],
  Eruption: [
    [BEAT.burst - 1.35, 'inhale'],
    [BEAT.burst, 'burst'],
    [BEAT.drop + 0.3, 'drop'],
  ],
};

/** A clip whose second passed longer ago than this is left out: he came into view in the middle of the cast. */
const LATE = 0.25;

/** The clip that starts between two ages (s) of `spell`, the newest if several do. */
export function soundDue(spell: Spell, from: number, to: number): LordClip | undefined {
  return LORD_SOUND[spell].findLast(([at]) => from < at && at <= to && to - at < LATE)?.[1];
}
