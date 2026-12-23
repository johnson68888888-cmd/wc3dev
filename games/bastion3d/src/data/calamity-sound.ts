// What the calamities sound like: a charge starts at a second of a clip, a blow with what happens in the world.
import type { Cue } from '@wc3dev/sfx';
import { JAWS } from './calamity-matriarch.ts';
import { blowCue, chargeCue, clipDue, type SoundRows } from './cast-sound.ts';

const charge = chargeCue('calamity');
const blow = blowCue('calamity');
const strike: Cue = { ...blow, duck: [0.72, 0.5] };
const loose = (vol: number, gap = 80): Cue => ({ gap, tier: 2, vol, jitter: 0.05 });
export const CALAMITY_CUES = {
  snarl: charge,
  chomp: strike,
  coil: charge,
  lash: strike,
  retch: charge,
  gush: loose(0.6),
  splash: loose(0.65),
  draught: { ...charge, vol: 0.95 },
  sink: charge,
  plunge: strike,
  ridge: { ...charge, vol: 0.9 },
  breach: blow,
  fall: loose(0.95, 200),
  rear: charge,
  sunder: { ...charge, vol: 1 },
  maw: blow,
  gnash: loose(0.7),
  gulp: loose(0.7),
  howl: blow,
  heave: loose(0.75, 200),
} as const satisfies Record<string, Cue>;
export type CalamitySound = keyof typeof CALAMITY_CUES;

/** By clip of the matriarch. */
export const CALAMITY_CHARGES: Readonly<Record<string, SoundRows<CalamitySound>>> = {
  Bite: [[0.12, 'snarl']],
  Sweep: [[0.2, 'coil']],
  Spit: [[0.01, 'retch']],
  Dive: [[0.01, 'sink']],
  Devour: [[0.02, 'rear']],
};
/** By kind of omen, in seconds after it. */
export const CALAMITY_BLOWS: Readonly<Record<string, SoundRows<CalamitySound>>> = {
  chomp: [[0, 'chomp']],
  lash: [[0, 'lash']],
  glob: [[0, 'gush']],
  pool: [[0, 'splash']],
  draught: [[0, 'draught']],
  plunge: [[0, 'plunge']],
  ridge: [[0, 'ridge']],
  breach: [[0, 'breach']],
  fall: [[0, 'fall']],
  jaws: [
    [0, 'sunder'],
    [JAWS.bite, 'maw'],
    [JAWS.chews[0], 'gnash'],
    [JAWS.chews[1], 'gnash'],
    [JAWS.gulp[0] + 0.05, 'gulp'],
    [JAWS.falls + 0.6, 'plunge'],
  ],
  rage: [[0, 'howl']],
};
/** Rows start at 0 and the first frame may too, so the span reaches back a hair. */
export const calamitySoundDue = (
  rows: SoundRows<CalamitySound> | undefined,
  from: number,
  to: number,
): CalamitySound | undefined => rows && clipDue(rows, from <= 0 ? -0.001 : from, to);
