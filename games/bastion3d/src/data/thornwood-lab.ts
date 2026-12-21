// Thornwood in the shared clearing. Contact, stride and dust coordinates are in the facing (+Z) rig's local units.
import type { CanyonModel } from './canyon-lab.ts';

export const THORNWOOD_VIEW = {
  name: '荆棘古林',
  overview: 'thornwood',
  x: -15.8,
  z: 41.2,
  frame: [46, 1.2, 0, 0.58],
} as const;

/** The crowned stag's signature cast, shown only in the lab: thorns tear out of the ground in a strip ahead of him,
 *  near end first, stand, then sink back into bleeding earth. Metres and seconds; the hit is the Attack clip's. */
export const THORN_TIDE = {
  name: '荆棘血潮',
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
  /** Each thicket stands this long, then sinks over `sink`. */
  hold: 1.3,
  sink: 1.1,
  /** Height of the antler pair the tide ends in. */
  crown: 5.2,
  /** Pause after the clip before the next cast, also the overview's rest between the stag's two casts. */
  rest: 2.4,
} as const;

/** The net hunter's skill cast, shown only in the lab: the bolt is lobbed, its net opens on the way down and pins a
 *  circle of ground. Metres and seconds. */
export const NET_CAST = {
  name: '捕网',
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
/** The skill each forest actor can show under its own button; `flight` brings the practice target along. */
const LAB_CASTS: Record<string, LabCast> = {
  'crown-stag': THORN_TIDE,
  'net-hunter': NET_CAST,
};
export const labCast = (model = ''): LabCast | undefined => LAB_CASTS[model];

const actors: readonly CanyonModel[] = [
  {
    name: '荆冠鹿王',
    model: 'crown-stag',
    x: -19,
    z: 45,
    scale: 7.6,
    frame: [17.8, 3.65, -0.46, 0.23],
    actor: {
      stride: 0.379,
      strikeView: [21.6, 4.42, -0.7, 0.23],
      spellView: [30, 7.5, -0.62, 0.42],
      contact: [0.149, 0.587, 0.822],
      dust: [
        [0.548, 0.244, 0.51],
        [0.556, -0.22, 0.498],
      ],
    },
  },
  {
    name: '古树卫士',
    model: 'tomb-oak',
    x: -28,
    z: 45,
    scale: 4.65,
    frame: [10.45, 2.08, -0.66, 0.24],
    actor: { stride: 0.377, strikeView: [13.15, 2.85, -0.74, 0.22], contact: [-0.2231, 0, 0.5408], dust: [] },
  },
  {
    name: '獠牙野猪',
    model: 'tusk-boar',
    x: -34,
    z: 45,
    scale: 2.81,
    frame: [5.5, 0.88, -0.95, 0.28],
    actor: {
      stride: 0.307,
      strikeView: [6, 0.93, -1.08, 0.24],
      contact: [0.059, 0.272, 0.764],
      dust: [
        [0.539, 0.175, 0.333],
        [0.645, -0.166, 0.498],
      ],
    },
  },
  {
    name: '织网巨蛛',
    model: 'web-spider',
    x: -40,
    z: 45,
    scale: 2.65,
    frame: [5.03, 0.68, -0.54, 0.53],
    actor: { stride: 0.204, contact: [-0.106, 0.085, 0.395], dust: [] },
  },
  {
    name: '铁甲锹甲',
    model: 'iron-stag-beetle',
    x: -9.8,
    z: 45,
    scale: 2.47,
    frame: [4.8, 0.38, -0.42, 0.68],
    actor: { stride: 0.174, strikeView: [5, 0.45, -0.27, 0.93], contact: [0.006, 0.05, 0.601], dust: [] },
  },
  {
    name: '林地枪卫',
    model: 'woodland-pikeman',
    x: -4,
    z: 45,
    scale: 1.96,
    frame: [5.67, 1.17, -0.92, 0.17],
    actor: { stride: 0.727, strikeView: [5.81, 1.12, -1.12, 0.23], contact: [-0.241, 0.571, 1.286], dust: [] },
  },
  {
    name: '捕网猎手',
    model: 'net-hunter',
    x: 1,
    z: 45,
    scale: 1.91,
    frame: [4.5, 0.97, -0.72, 0.21],
    actor: {
      stride: 0.727,
      shot: 'bolt',
      spellView: [15, 1.5, -0.95, 0.36],
      contact: [-0.077, 0.777, 3.9],
      dust: [],
    },
  },
  {
    name: '护林祭司',
    model: 'ivory-priestess',
    x: 6,
    z: 45,
    scale: 1.96,
    frame: [5.15, 1.11, 0.46, 0.17],
    actor: {
      stride: 0.54,
      shot: 'grace',
      strikeView: [5.53, 1.23, 0.64, 0.18],
      contact: [0.044, 0.711, 3.58],
      dust: [],
    },
  },
  {
    name: '驮货牦牛',
    model: 'caravan-yak',
    x: 11,
    z: 45,
    scale: 3.24,
    frame: [6.14, 1.2, -0.88, 0.27],
    actor: { stride: 0.309, opening: 'Walk', pacific: true, contact: [0, 0, 0], dust: [] },
  },
];

const scenery: readonly CanyonModel[] = [
  {
    name: '树脂工坊',
    model: 'resin-works',
    landmark: true,
    x: -17.8,
    z: 30.7,
    scale: 6.6,
    frame: [14.6, 3.33, 0.48, 0.34],
  },
  {
    name: '守林人营地',
    model: 'warden-lodge',
    landmark: true,
    x: -3,
    z: 31.2,
    scale: 6.05,
    frame: [13.92, 3.22, -0.48, 0.35],
  },
  {
    name: '林间商站',
    model: 'forest-depot',
    landmark: true,
    x: 9.2,
    z: 31.4,
    scale: 6.8,
    frame: [13.5, 2.97, 0.53, 0.38],
  },
  {
    name: '树脂陶罐',
    model: 'resin-jar',
    scenery: true,
    x: -13.5,
    z: 34.2,
    scale: 1.26,
    frame: [2.84, 0.53, 0.39, 0.44],
  },
  {
    name: '鹿角祭石',
    model: 'antler-stone',
    scenery: true,
    x: -26.5,
    z: 31.6,
    scale: 4.48,
    frame: [9.6, 2.03, -0.3, 0.26],
  },
  {
    name: '巨蛛卵囊',
    model: 'spider-brood',
    scenery: true,
    x: -40.5,
    z: 36.2,
    scale: 3.1,
    frame: [5.9, 0.76, 0.48, 0.54],
  },
  {
    name: '野猪拱土窝',
    model: 'boar-wallow',
    scenery: true,
    x: -34.5,
    z: 34.2,
    scale: 4.3,
    frame: [7.57, 0.7, -0.48, 0.67],
  },
  {
    name: '锹甲蜕壳',
    model: 'beetle-husk',
    scenery: true,
    x: -9.6,
    z: 36.2,
    scale: 2.88,
    frame: [4.7, 0.36, -0.76, 0.67],
  },
  {
    name: '架阵长枪',
    model: 'braced-pike',
    scenery: true,
    equipment: true,
    x: -4.68,
    z: 35.45,
    scale: 2.46,
    frame: [5.49, 1.22, 0.27, 0.18],
  },
  {
    name: '猎网弩',
    model: 'net-crossbow',
    scenery: true,
    equipment: true,
    x: -2.38,
    z: 35.45,
    scale: 1.45,
    frame: [2.5, 0.22, -0.41, 0.89],
  },
  {
    name: '琥珀木杖',
    model: 'amber-staff',
    scenery: true,
    equipment: true,
    x: -0.51,
    z: 35.45,
    scale: 2.13,
    frame: [4.5, 1.06, 0.18, 0.15],
  },
];

export const THORNWOOD_MODELS: readonly CanyonModel[] = [...actors, ...scenery];
