// What the sky forge sounds like: a charge starts at a second of a move or of a tower's cycle, a blow is heard where
// and when it happens (by the kind of its note).
import type { Cue } from '@wc3dev/sfx';
import { blowCue, chargeCue, clipDue, type SoundRows } from './cast-sound.ts';
import { END, INVERT, STARFALL } from './sky-boss.ts';

/** Many machines strike at once: they stay behind the emperor. */
const light = (vol: number, gap = 80): Cue => ({ gap, tier: 1, vol, jitter: 0.05 });
const heavy = (vol: number, gap = 150): Cue => ({ gap, tier: 2, vol, jitter: 0.03, duck: [0.7, 0.5] });
const charge = chargeCue('sky');
const blow = blowCue('sky');
/** His common blows come every other second: the music only bows to them. */
const strike: Cue = { ...blow, duck: [0.72, 0.5] };
export const SKY_CUES = {
  cock: charge,
  fulgur: strike,
  spread: charge,
  clap: blow,
  inhale: charge,
  breath: { ...blow, vol: 0.85 },
  geyser: light(0.6, 70),
  rings: charge,
  cannon: blow,
  stir: charge,
  roar: blow,
  surge: charge,
  unveil: blow,
  swing: charge,
  maul: strike,
  launch: blow,
  fall: charge,
  crater: blow,
  forge: charge,
  cleft: blow,
  uproot: { ...charge, vol: 0.95 },
  slam: blow,
  starve: charge,
  roll: { ...charge, vol: 1 },
  supernova: blow,
  shot: light(0.5),
  rounds: light(0.42, 130),
  rail: light(0.8, 150),
  bolt: light(0.6, 90),
  chain: light(0.45, 90),
  coil: light(0.4, 300),
  lance: light(0.8, 150),
  rocket: light(0.4, 70),
  blast: light(0.55, 70),
  lift: light(0.6, 300),
  siege: heavy(0.95),
  gather: light(0.6, 400),
  doom: heavy(1, 300),
  spark: light(0.25, 120),
  punch: light(0.55),
  quake: heavy(0.8),
  rend: light(0.45),
  gust: light(0.5, 120),
  mend: light(0.35, 250),
  pulse: light(0.65, 150),
  leap: light(0.35, 120),
  pin: light(0.45, 55),
  blade: light(0.5),
  part: heavy(0.85),
  rift: heavy(0.85),
  flame: light(0.5, 160),
  bite: light(0.5),
  crystal: heavy(0.9),
  crush: heavy(0.75),
  dig: light(0.75, 200),
  shatter: heavy(0.95),
  shield: heavy(0.8, 300),
} as const satisfies Record<string, Cue>;
export type SkySound = keyof typeof SKY_CUES;
export const SKY_SOUNDS = Object.keys(SKY_CUES) as SkySound[];

const claw: SoundRows<SkySound> = [[0.12, 'swing']];
const fist: SoundRows<SkySound> = [[0.06, 'cock']];
/** By machine and clip of its move; a tower's cycle is its clip `fire`. */
export const SKY_MOVES: Readonly<Record<string, Readonly<Record<string, SoundRows<SkySound>>>>> = {
  J2: {
    Attack: fist,
    AttackL: fist,
    Clap: [[0.15, 'spread']],
    Breath: [
      [0.1, 'inhale'],
      [1.1, 'breath'],
    ],
    Cannon: [[0.2, 'rings']],
    Wake: [
      [1.55, 'stir'],
      [3.15, 'roar'],
    ],
    Ascend: [[0.1, 'surge']],
  },
  J3: {
    Attack: claw,
    AttackL: claw,
    Dive: [[STARFALL.strike - 1.3, 'fall']],
    Verdict: [[0.6, 'forge']],
    End: [[END.night, 'starve']],
  },
  T06: { fire: [[0.03, 'coil']] },
  T10: { fire: [[0.05, 'gather']] },
};
/** The sound that starts between two seconds of `clip`. */
export const skySoundDue = (id: string, clip: string, from: number, to: number): SkySound | undefined =>
  clipDue(SKY_MOVES[id]?.[clip] ?? [], from, to);

/** By what happened; where its size decides, from the greatest down. */
export const SKY_NOTES: Readonly<Record<string, readonly (readonly [over: number, sound: SkySound | ''])[]>> = {
  // the great guns have a voice of their own
  muzzle: [
    [2, ''],
    [0.9, 'shot'],
    [0, 'rocket'],
  ],
  tracer: [[-1, 'rounds']],
  boom: [
    [5, 'siege'],
    [0, 'blast'],
  ],
  rail: [[0, 'rail']],
  // the side limbs and the emperor's own bolt belong to a louder sound
  fork: [
    [1.5, ''],
    [0.9, 'bolt'],
  ],
  chain: [[0, 'chain']],
  lance: [[0, 'lance']],
  lift: [[0, 'lift']],
  doom: [[0, 'doom']],
  nova: [[0, 'blast']],
  spark: [[0, 'spark']],
  shock: [[0, 'spark']],
  fist: [[0, 'punch']],
  quake: [[0, 'quake']],
  fulgur: [[0, 'fulgur']],
  rend: [[0, 'rend']],
  gale: [[0, 'gust']],
  squall: [
    [15, 'clap'],
    [0, 'gust'],
  ],
  geyser: [[0, 'geyser']],
  furrow: [[0, 'cannon']],
  // its size is the key of whoever it hangs over, on either side of 0
  verdict: [[Number.NEGATIVE_INFINITY, 'pin']],
  leap: [[0, 'leap']],
  pulse: [[0, 'pulse']],
  mend: [[0, 'mend']],
  rift: [[0, 'rift']],
  starfire: [[-1, 'flame']],
  gnash: [[0, 'bite']],
  crown: [[0, 'crystal']],
  slash: [[0, 'blade']],
  parting: [[0, 'part']],
  crush: [[0, 'crush']],
  dig: [[0, 'dig']],
  shatter: [[0, 'shatter']],
  burst: [[0, 'shield']],
  unveil: [[0, 'unveil']],
  maul: [[0, 'maul']],
  launch: [[0, 'launch']],
  crater: [[0, 'crater']],
  cleft: [[0, 'cleft']],
  weightless: [[0, 'uproot']],
  slam: [[0, 'slam']],
  sunk: [[0, 'roll']],
  supernova: [[0, 'supernova']],
  aftershock: [[0, 'quake']],
};
export const skyNoteSound = (kind: string, size: number): SkySound | '' =>
  SKY_NOTES[kind]?.find(([over]) => size > over)?.[1] ?? '';
/** Charges that a note starts: seconds until the blow that cuts them off. */
export const HELD = { uproot: INVERT.down - INVERT.lift, roll: END.burst - END.land } as const;
