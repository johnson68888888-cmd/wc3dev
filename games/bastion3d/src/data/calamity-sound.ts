// What the calamities sound like: a charge starts at a second of a clip, a blow with what happens in the world.
import type { Cue } from '@wc3dev/sfx';
import { CAGE, RAKE, UPROOT } from './calamity-emperor.ts';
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
  raise: loose(0.6),
  rap: { ...loose(0.8), jitter: 0.12 },
  toll: strike,
  reach: charge,
  scrape: strike,
  sprout: blow,
  clutch: strike,
  inhale: charge,
  knell: blow,
  delve: charge,
  wrench: { ...charge, vol: 1 },
  uprooted: strike,
  capsize: blow,
  crumble: loose(0.75, 200),
  portcullis: strike,
  grasp: loose(0.85),
  palm: { ...loose(0.45, 120), jitter: 0.12 },
} as const satisfies Record<string, Cue>;
export type CalamitySound = keyof typeof CALAMITY_CUES;

/** By clip; no two calamities share a name for a move. */
export const CALAMITY_CHARGES: Readonly<Record<string, SoundRows<CalamitySound>>> = {
  Bite: [[0.12, 'snarl']],
  Sweep: [[0.2, 'coil']],
  Spit: [[0.01, 'retch']],
  Dive: [[0.01, 'sink']],
  Devour: [[0.02, 'rear']],
  Decree: [[0.16, 'raise']],
  Rake: [[0.2, 'reach']],
  Knell: [[0.03, 'inhale']],
  Uproot: [[0.2, 'delve']],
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
  prick: [[0, 'rap']],
  toll: [[0, 'toll']],
  rake: [
    [0, 'scrape'],
    [RAKE.burst, 'uprooted'],
  ],
  cage: [
    [0, 'sprout'],
    [CAGE.shuts, 'clutch'],
    [CAGE.lasts, 'capsize'],
  ],
  knell: [[0, 'knell']],
  uproot: [
    [0, 'wrench'],
    [UPROOT.heave, 'uprooted'],
    [UPROOT.slam, 'capsize'],
    [UPROOT.crumbles, 'crumble'],
  ],
  grip: [[0, 'grasp']],
  tread: [[0, 'palm']],
};
/** Rows start at 0 and the first frame may too, so the span reaches back a hair. */
export const calamitySoundDue = (
  rows: SoundRows<CalamitySound> | undefined,
  from: number,
  to: number,
): CalamitySound | undefined => rows && clipDue(rows, from <= 0 ? -0.001 : from, to);
