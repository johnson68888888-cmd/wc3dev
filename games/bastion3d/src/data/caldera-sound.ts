// What the mountain lord's casts sound like: which clip starts at which second of the cast, and how it is played.
import type { Cue } from '@wc3dev/sfx';
import { CAST_TIME, landing, RIFT, type Spell } from './caldera.ts';
import { BEAT, CALL } from './caldera-beat.ts';
import { blowCue, chargeCue, clipDue, type SoundRows } from './cast-sound.ts';

const charge = chargeCue('lord');
const blow = blowCue('lord');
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
export const LORD_SOUND: Record<Spell, SoundRows<LordClip>> = {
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

/** The clip that starts between two ages (s) of `spell`, the newest if several do. */
export const soundDue = (spell: Spell, from: number, to: number): LordClip | undefined =>
  clipDue(LORD_SOUND[spell], from, to);
