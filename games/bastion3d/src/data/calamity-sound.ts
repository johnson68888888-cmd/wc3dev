// What the calamities sound like: a charge starts at a second of a clip, a blow with what happens in the world.

import type { CalamityId } from './calamity.ts';
import { LANCE, RIP } from './calamity-crimson.ts';
import type { CalamitySound } from './calamity-cues.ts';
import { CLEAVE, eclipseClip, NIGHT_RIFT, SUNDER } from './calamity-eclipse.ts';
import { CAGE, RAKE, UPROOT } from './calamity-emperor.ts';
import { ENGINE_BLOWS, ENGINE_CHARGES } from './calamity-engine-sound.ts';
import { JAWS } from './calamity-matriarch.ts';
import { BLOOD_STAR, HARVEST } from './calamity-retinue.ts';
import { BLADES, FLASH, PYRE, REAP, rainAt, SEVEN } from './calamity-sun.ts';
import { CUTS, WALTZ } from './calamity-waltz.ts';
import { SHOWER, SUMMON, VIGIL } from './calamity-widow.ts';
import { clipDue, type SoundRows } from './cast-sound.ts';

const STARFALLS = eclipseClip('Starfall').hits?.[1] ?? 0;

/** Both forms use a clip called Banquet, but only the winged one stops time. */
export const WALTZ_CHARGE: SoundRows<CalamitySound> = [[0.01, 'bloodsword']];
export function chargesFor(form: CalamityId, clip: string): SoundRows<CalamitySound> | undefined {
  return form === 'V13' && clip === 'Banquet' ? WALTZ_CHARGE : CALAMITY_CHARGES[clip];
}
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
  Reap: [[0.1, 'solarEdge']],
  Pyre: [[0.4, 'kindling']],
  Blades: [[0.18, 'quiver']],
  Flash: [[0.05, 'mirage']],
  Seven: [
    [0.05, 'mirage'],
    [1.55, 'mirage'],
  ],
  Talons: [[0.02, 'veil']],
  Shower: [[0.11, 'unfan']],
  Summon: [[0.01, 'liftStone']],
  Swap: [[0.06, 'veil']],
  Banquet: [
    [0.01, 'unfan'],
    [1.45, 'signal'],
  ],
  Rip: [[0.04, 'wing']],
  Lance: [[0.46, 'skewer']],
  Swarm: [[0.02, 'wing']],
  Puppets: [
    [0.06, 'wing'],
    [0.66, 'tether'],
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
    [0, 'brand'],
    [REAP.burns.wait, 'spurt'],
  ],
  flash: [
    [0, 'vanish'],
    ...Array.from(
      { length: FLASH.cuts },
      (_, i) => [FLASH.first + FLASH.beat * i, i % 2 ? 'whisk' : 'blinkcut'] as const,
    ),
  ],
  burst: [[0, 'stormsteel']],
  pyre: [[0, 'torrent'], ...Array.from({ length: PYRE.hops }, (_, i) => [PYRE.beat * (i + 1), 'spurt'] as const)],
  blades: [
    ...Array.from({ length: BLADES.n }, (_, i) => [BLADES.first + i * BLADES.beat, 'rainsteel'] as const),
    [1.25, 'recall'],
    ...Array.from({ length: BLADES.n }, (_, i) => [1.25 + rainAt(i), 'rainsteel'] as const),
  ],
  seven: [
    [0, 'vanish'],
    ...SEVEN.strikes.map((at, i) => [at, i % 2 ? 'whisk' : 'blinkcut'] as const),
    [SEVEN.back, 'recall'],
  ],
  sever: [
    [0, 'rend'],
    [SEVEN.opens, 'unveil'],
    [SEVEN.shuts, 'seventh'],
  ],
  claw: [[0, 'carmine']],
  clench: [[0, 'ruby']],
  bloom: [[0, 'ruby']],
  shower: [
    [SHOWER.first, 'redrain'],
    [SHOWER.first + SHOWER.beat, 'redrain'],
    [SHOWER.first + SHOWER.beat * 2, 'redrain'],
    [SHOWER.first + SHOWER.beat * 2 + 0.5, 'ruby'],
  ],
  coffin: [
    [0, 'casket'],
    [SUMMON.lids, 'lids'],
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
    [0, 'bats'],
    [0.3, 'recall'],
  ],
  vigil: [
    [0.3, 'spires'],
    [VIGIL.snap, 'snap'],
    [VIGIL.lands, 'banquet'],
    [VIGIL.breaks, 'ruby'],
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
    [0, 'dart'],
    [LANCE.flight, 'impale'],
    [LANCE.flight + LANCE.blooms, 'thorns'],
    [LANCE.flight + LANCE.blooms + 0.75, 'ruby'],
  ],
  river: [
    [0, 'flock'],
    [0.3, 'bats'],
    [0.7, 'gush'],
  ],
  alight: [[0, 'breach']],
  strings: [[0, 'dart']],
  crush: [[0, 'puppets']],
  // in seconds after the floor is shown
  waltz: [
    [0.02, 'recall'],
    [WALTZ.stops - WALTZ.lays, 'freeze'],
    [WALTZ.dances - WALTZ.lays, 'dance'],
    [WALTZ.ends - WALTZ.lays, 'shiver'],
    [WALTZ.snap - WALTZ.lays, 'decree'],
    ...CUTS.map((at, i) => [at - WALTZ.lays, i % 2 ? 'blinkcut' : 'whisk'] as const),
  ],
  encore: [
    [0, 'finale'],
    [0.3, 'ruby'],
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
