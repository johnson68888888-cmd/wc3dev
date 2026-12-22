// The Thornwood actors' skills. The crowned stag's shapes, timing and combat numbers are the ones a match uses, for the
// hits and for the picture alike; the net hunter's and the spider's rows are shown only in the model lab so far.
/** Seconds a dead thorn takes to dry, droop and crumble. */
import { t } from '../i18n/t.ts';

export const WITHER = 1.8;

/** The crowned stag's signature cast: thorns tear out of the ground in a strip ahead of him,
 *  near end first, stand, then wither. Metres and seconds; the hit is the Attack clip's. */
export const THORN_TIDE = {
  name: t`荆棘血潮`,
  /** Where the strip starts and ends ahead of his middle, and its half width. */
  near: 3.2,
  far: 17,
  half: 1.9,
  /** Thicket spots along the strip. */
  rows: 10,
  /** Ground starts to split this long before the hit. */
  warn: 1.3,
  /** The eruption runs from the near to the far end in this time. */
  wave: 0.35,
  /** Each thicket stands this long, then withers. */
  hold: 1.3,
  /** Height of the antlers the tide ends in. */
  crown: 5.2,
  /** Two pairs of antlers snap shut on the last `long` metres, `snap` s after the wave gets there; whoever the tide
   *  strikes there stays dazed `daze` s longer. */
  bite: { long: 4, snap: 0.28, daze: 0.5 },
  /** Pause after the clip before the next cast, also the overview's rest between the stag's casts. */
  rest: 4.6,
} as const;

/** The stag's circle skill: thickets burst out all round him, inner ones first, clawing outward
 *  like an opening crown. Metres and seconds. */
export const THORN_BLOOM = {
  name: t`万棘绽放`,
  radius: 8,
  /** Clear ground beside his flanks; before and behind him, where his body is, `body` metres more. */
  inner: 2.4,
  body: 1.6,
  clumps: 26,
  warn: 1.45,
  wave: 0.28,
  hold: 1.4,
  rest: 4.6,
} as const;

/** The stag's charge: he lowers his antlers, then runs down a straight lane. Embers off the antler tips draw a trail
 *  of blood light and his hooves turn the ground over. Metres and seconds. */
export const HORN_RUSH = {
  name: t`血角冲撞`,
  /** The lane's length and half width, from his chest on; terrain in the way shortens the run. */
  run: 10,
  half: 1,
  /** His chest is this far ahead of his middle. */
  chest: 2.6,
  warn: 1,
  /** The run itself. */
  dash: 0.45,
  /** He tosses his crown at the end and stands. */
  toss: 0.65,
  /** The turned ground lies this long, then settles. */
  hold: 1.6,
  rest: 4.6,
} as const;

/** The stag's passive aura: within `radius` his heart draws blood out of the ground. Metres and seconds. */
export const BLOOD_THIRST = {
  name: t`噬血之心`,
  radius: 6,
  /** Enemies inside walk and heal at these factors. */
  spd: 0.85,
  heal: 0.5,
  /** Width of the world cells that soak through one by one. */
  cell: 1.2,
  /** Beads of blood the heart drinks on each beat: they rise and hang, then are pulled in. */
  beads: 60,
  hang: 2.2,
  pull: 0.9,
  /** Puffs of red haze let out every `drift` seconds. */
  haze: 12,
  drift: 2.5,
} as const;

/** Whether a point `z` metres ahead of where the tide was cast lies between its closing antlers. */
export const inBite = (z: number): boolean => z >= THORN_TIDE.far - THORN_TIDE.bite.long;

/** What the stag's casts do and when he uses them, in LAB_CASTS order. `mul`: of his plain blow, armour ignored;
 *  `cooldown` from the start of a cast; `crowd`: population of enemies in the area that makes it worth casting (a hero
 *  counts as STAG_AI.hero). Soldiers are thrown `knock` m. */
export const STAG_CASTS = [
  { ...THORN_TIDE, mul: 1.6, cooldown: 18, crowd: 4, daze: 1.2, knock: 0, sunder: 0, sunderTime: 0 },
  { ...THORN_BLOOM, mul: 1.3, cooldown: 14, crowd: 5, daze: 0, knock: 3.5, sunder: 0, sunderTime: 0 },
  { ...HORN_RUSH, mul: 1.4, cooldown: 15, crowd: 3, daze: 0, knock: 3, sunder: 3, sunderTime: 6 },
] as const;
export const STAG_CAST = { tide: 0, bloom: 1, rush: 2 } as const;
/** How the stag picks a cast. */
export const STAG_AI = {
  /** Steps between two looks at the field, and seconds after a cast before the next one. */
  think: 5,
  recover: 2.6,
  /** What a hero counts as in a crowd. */
  hero: 4,
  /** The charge goes for the thickest knot at least this far off, counted within `knot` m, after a clear run. */
  far: 6,
  knot: 2.5,
  clear: 4,
} as const;

/** The net hunter's skill cast, shown only in the lab: the bolt is lobbed, its net opens on the way down and pins a
 *  circle of ground. Metres and seconds. */
export const NET_CAST = {
  name: t`捕网`,
  radius: 2.5,
  /** Top of the lob above the straight line, and seconds in the air. */
  lift: 1.9,
  flight: 0.8,
  /** The net settles, lies there for the slow's three seconds, then frays away. */
  settle: 0.3,
  hold: 3,
  fray: 0.9,
  rest: 4.6,
} as const;

/** The web a spider's bite leaves on the ground. Metres and seconds; each new bite keeps it alive. */
export const WEB_PATCH = { size: 4, open: 0.28, hold: 1.8, fray: 0.9 } as const;

type LabCast = { name: string; rest: number; flight?: number };
/** The skills each forest actor can show under their own buttons; `flight` brings the practice target along. */
const LAB_CASTS: Record<string, readonly LabCast[]> = {
  'crown-stag': [THORN_TIDE, THORN_BLOOM, HORN_RUSH],
  'net-hunter': [NET_CAST],
};
export const labCast = (model = '', skill = 0): LabCast | undefined => LAB_CASTS[model]?.[skill];
