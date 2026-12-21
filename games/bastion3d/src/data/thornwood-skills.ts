// The Thornwood actors' lab skills and the crowned stag's aura: shapes and timing of effects shown only in the model
// lab.
/** Seconds a dead thorn takes to dry, droop and crumble. */
import { t } from '../i18n/t.ts';

export const WITHER = 1.8;

/** The crowned stag's signature cast, shown only in the lab: thorns tear out of the ground in a strip ahead of him,
 *  near end first, stand, then wither. Metres and seconds; the hit is the Attack clip's. */
export const THORN_TIDE = {
  name: t`荆棘血潮`,
  /** Where the strip starts and ends ahead of his chest, and its half width. */
  near: 3.2,
  far: 17,
  half: 1.9,
  /** Thicket spots along the strip. */
  rows: 10,
  /** Ground starts to split this long before the hit. */
  warn: 0.75,
  /** The eruption runs from the near to the far end in this time. */
  wave: 0.5,
  /** Each thicket stands this long, then withers. */
  hold: 1.3,
  /** Height of the antler pair the tide ends in. */
  crown: 5.2,
  /** Pause after the clip before the next cast, also the overview's rest between the stag's casts. */
  rest: 4.6,
} as const;

/** The stag's circle skill, shown only in the lab: thickets burst out all round him, inner ones first, clawing outward
 *  like an opening crown. Metres and seconds. */
export const THORN_BLOOM = {
  name: t`万棘绽放`,
  radius: 8,
  /** Clear ground beside his flanks; before and behind him, where his body is, `body` metres more. */
  inner: 2.4,
  body: 1.6,
  clumps: 26,
  warn: 0.9,
  wave: 0.4,
  hold: 1.4,
  rest: 4.6,
} as const;

/** The stag's passive aura: within `radius` his heart draws blood out of the ground. Metres and seconds. */
export const BLOOD_THIRST = {
  radius: 6,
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
  'crown-stag': [THORN_TIDE, THORN_BLOOM],
  'net-hunter': [NET_CAST],
};
export const labCast = (model = '', skill = 0): LabCast | undefined => LAB_CASTS[model]?.[skill];
