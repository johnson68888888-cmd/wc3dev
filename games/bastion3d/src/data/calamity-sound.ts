// What the calamities sound like: a charge starts at a second of a clip, a blow with what happens in the world.

import { LANCE, RIP } from './calamity-crimson.ts';
import type { CalamitySound } from './calamity-cues.ts';
import { CLEAVE, eclipseClip, NIGHT_RIFT, SUNDER } from './calamity-eclipse.ts';
import { CAGE, RAKE, UPROOT } from './calamity-emperor.ts';
import { ENGINE_BLOWS, ENGINE_CHARGES } from './calamity-engine-sound.ts';
import { JAWS } from './calamity-matriarch.ts';
import { BLOOD_STAR, HARVEST } from './calamity-retinue.ts';
import { BLADES, PYRE, REAP, SEVEN } from './calamity-sun.ts';
import { WALTZ } from './calamity-waltz.ts';
import { SHOWER, SUMMON, VIGIL } from './calamity-widow.ts';
import { clipDue, type SoundRows } from './cast-sound.ts';

const STARFALLS = eclipseClip('Starfall').hits?.[1] ?? 0;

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
  Talons: [[0.02, 'stoop']],
  Shower: [[0.11, 'furl']],
  Summon: [[0.01, 'furl']],
  Swap: [[0.06, 'stoop']],
  Banquet: [
    [0.01, 'furl'],
    [1.45, 'raise'],
  ],
  Rip: [[0.04, 'stoop']],
  Lance: [[0.46, 'whet']],
  Swarm: [[0.02, 'stoop']],
  Puppets: [
    [0.06, 'stoop'],
    [0.66, 'inhale'],
  ],
  ...ENGINE_CHARGES,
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
  claw: [
    [0, 'slash'],
    [0.07, 'furrow'],
  ],
  clench: [[0, 'shatter']],
  bloom: [[0, 'thorns']],
  shower: [
    [SHOWER.first, 'splash'],
    [SHOWER.first + SHOWER.beat, 'splash'],
    [SHOWER.first + SHOWER.beat * 2, 'splash'],
    [SHOWER.first + SHOWER.beat * 2 + 0.5, 'shatter'],
  ],
  coffin: [
    [0, 'uprooted'],
    [SUMMON.lids, 'portcullis'],
  ],
  mow: [[0, 'whisk']],
  moon: [[0, 'slash']],
  starfall: [
    [0.13, 'shiver'],
    [BLOOD_STAR.falls + 0.1, 'thorns'],
    [BLOOD_STAR.bursts, 'shatter'],
  ],
  harvest: [
    [0, 'plunge'],
    [HARVEST.draws, 'recall'],
    [HARVEST.bursts, 'thorns'],
  ],
  splinters: [[0, 'shatter']],
  lunge: [[0, 'whisk']],
  bolt: [
    [0, 'dart'],
    [0.4, 'gush'],
  ],
  bats: [
    [0, 'vanish'],
    [0.3, 'recall'],
  ],
  vigil: [
    [0.3, 'gather'],
    [VIGIL.snap, 'gnash'],
    [VIGIL.lands, 'firmament'],
    [VIGIL.breaks, 'shatter'],
  ],
  bud: [
    [0.05, 'uprooted'],
    [0.9, 'clutch'],
    [1.5, 'gather'],
  ],
  unfurl: [[0, 'unveil']],
  cross: [
    [0, 'rend'],
    [RIP.wait, 'thorns'],
  ],
  lance: [
    [0, 'vanish'],
    [LANCE.flight, 'crash'],
    [LANCE.flight + LANCE.blooms, 'thorns'],
    [LANCE.flight + LANCE.blooms + 0.75, 'shatter'],
  ],
  river: [
    [0, 'vanish'],
    [0.3, 'recall'],
    [0.7, 'gush'],
  ],
  alight: [[0, 'breach']],
  strings: [[0, 'dart']],
  crush: [
    [0, 'clutch'],
    [0.24, 'breach'],
  ],
  // in seconds after the floor is shown
  waltz: [
    [0.02, 'recall'],
    [0.14, 'shiver'],
    [WALTZ.stops - WALTZ.lays, 'toll'],
    [WALTZ.dances - WALTZ.lays, 'dart'],
    [0.76, 'whisk'],
    [WALTZ.ends - WALTZ.lays, 'shiver'],
    [WALTZ.snap - WALTZ.lays, 'rap'],
    [WALTZ.snap - WALTZ.lays + 0.03, 'dart'],
    [WALTZ.snap - WALTZ.lays + 0.2, 'slash'],
  ],
  encore: [
    [0, 'rend'],
    [0.06, 'unveil'],
    [0.3, 'thorns'],
  ],
  shroud: [
    [0.85, 'furrow'],
    [1, 'gather'],
    [2.65, 'thorns'],
    [4.05, 'unveil'],
  ],
  ...ENGINE_BLOWS,
};
/** Rows start at 0 and the first frame may too, so the span reaches back a hair. */
export const calamitySoundDue = (
  rows: SoundRows<CalamitySound> | undefined,
  from: number,
  to: number,
): CalamitySound | undefined => rows && clipDue(rows, from <= 0 ? -0.001 : from, to);
