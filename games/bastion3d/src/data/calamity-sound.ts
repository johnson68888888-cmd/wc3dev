// What the calamities sound like: a charge starts at a second of a clip, a blow with what happens in the world.
import type { Cue } from '@wc3dev/sfx';
import { CLEAVE, eclipseClip, NIGHT_RIFT, SUNDER } from './calamity-eclipse.ts';
import { CAGE, RAKE, UPROOT } from './calamity-emperor.ts';
import { JAWS } from './calamity-matriarch.ts';
import { BLADES, PYRE, REAP, SEVEN } from './calamity-sun.ts';
import { blowCue, chargeCue, clipDue, type SoundRows } from './cast-sound.ts';

const STARFALLS = eclipseClip('Starfall').hits?.[1] ?? 0;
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
  whet: charge,
  slash: strike,
  shiver: loose(0.6, 120),
  whisk: loose(0.8),
  furrow: strike,
  shatter: loose(0.85, 120),
  ruffle: charge,
  dart: loose(0.7, 60),
  recall: loose(0.8),
  furl: charge,
  vanish: strike,
  stoop: charge,
  crash: blow,
  intone: { ...charge, vol: 1 },
  rend: strike,
  pry: { ...charge, vol: 1 },
  firmament: blow,
  thorns: loose(0.9, 200),
  gather: charge,
  unveil: blow,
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
  Cleave: [[0.24, 'whet']],
  Rift: [[0.42, 'whet']],
  Quills: [[0.32, 'ruffle']],
  Starfall: [
    [0.07, 'furl'],
    [STARFALLS - 0.3, 'stoop'],
  ],
  Sunder: [[0.18, 'intone']],
  Shroud: [[0.38, 'whet']],
  Reap: [[0.1, 'whet']],
  Pyre: [[0.4, 'whet']],
  Blades: [[0.18, 'ruffle']],
  Flash: [[0.05, 'furl']],
  Seven: [
    [0.05, 'whet'],
    [1.55, 'whet'],
  ],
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
  cleft: [
    [0, 'slash'],
    [CLEAVE.breaks, 'shiver'],
  ],
  sliver: [[0.02, 'whisk']],
  rift: [
    [0, 'furrow'],
    [NIGHT_RIFT.over + NIGHT_RIFT.stand, 'shatter'],
  ],
  quills: [
    [0, 'dart'],
    [0.12, 'dart'],
    [0.24, 'dart'],
    [1.26, 'recall'],
  ],
  leap: [[0, 'vanish']],
  crater: [[0, 'crash']],
  sunder: [
    [0, 'rend'],
    [SUNDER.hooked, 'pry'],
    [SUNDER.slam, 'firmament'],
  ],
  arise: [[0, 'slash']],
  reap: [
    [0, 'slash'],
    [REAP.burns.wait, 'thorns'],
  ],
  flash: [
    [0, 'vanish'],
    [0.2, 'whisk'],
    [0.4, 'whisk'],
    [0.6, 'whisk'],
  ],
  burst: [[0, 'crash']],
  pyre: [
    [0, 'furrow'],
    [PYRE.beat * 2, 'thorns'],
    [PYRE.beat * PYRE.hops, 'thorns'],
  ],
  blades: [
    [BLADES.first, 'furrow'],
    [BLADES.first + 0.2, 'shatter'],
    [BLADES.first + 0.4, 'furrow'],
    [1.25, 'recall'],
    [1.25 + BLADES.falls, 'shatter'],
    [1.25 + 0.8, 'furrow'],
    [1.25 + 1.05, 'shatter'],
  ],
  seven: [
    [0, 'vanish'],
    ...SEVEN.strikes.map((at, i) => [at, i % 2 ? 'whisk' : 'slash'] as const),
    [SEVEN.back, 'recall'],
  ],
  sever: [
    [0, 'rend'],
    [SEVEN.opens, 'unveil'],
    [SEVEN.shuts, 'firmament'],
  ],
  shroud: [
    [0.85, 'furrow'],
    [1, 'gather'],
    [2.65, 'thorns'],
    [4.05, 'unveil'],
  ],
};
/** Rows start at 0 and the first frame may too, so the span reaches back a hair. */
export const calamitySoundDue = (
  rows: SoundRows<CalamitySound> | undefined,
  from: number,
  to: number,
): CalamitySound | undefined => rows && clipDue(rows, from <= 0 ? -0.001 : from, to);
