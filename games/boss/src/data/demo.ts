// Demo numbers: terrain grid, walk path, act lengths, auto sequence, camera framing, night stage lighting, post.
import type { BruteAct } from '@wc3dev/brute';
import type { FieldGrid, Hills } from '@wc3dev/procgeo';
import type { GradeOpts, NightStageOpts } from '@wc3dev/render';

/** Seconds per walk cycle (two steps). */
export const T_WALK = 1.7;
/** Terrain grid (procgeo heightField), m: fine over the flat arena, coarsening over the hills. */
export const GROUND = { half: 120, inner: 24, step: 0.75, outerStep: 3 } as const satisfies FieldGrid;
/** Terrain relief (procgeo hillsH, distance from the centre), m: a flat arena rising into hills beyond ~22 m. */
export const HILLS = {
  bump: 0.05,
  bumpK: 0.4,
  bumpOct: 3,
  from: 22,
  full: 80,
  hillK: 0.025,
  amp: 9,
  base: 4,
} as const satisfies Hills;
/** Radius of the circle the boss walks, m. */
export const PATH_R = 6.5;
/** Length of the one-shot acts, s. */
export const DUR = { attack: 2.4, roar: 2.8 } as const satisfies Partial<Record<BruteAct, number>>;
/** Moment the slam lands / the roar sound starts, s into the act. */
export const HIT_T = 1.1;
export const ROAR_T = 0.45;
/** The slam lands this far ahead of the hands, m. */
export const HIT_AHEAD = 0.4;
/** Auto demo: [act, hold seconds] (one-shot acts hold until they end). */
export const SEQ = [
  ['walk', 7],
  ['attack', 0],
  ['walk', 5],
  ['roar', 0],
  ['idle', 2.5],
  ['walk', 6],
  ['attack', 0],
  ['roar', 0],
  ['idle', 2],
] as const satisfies readonly (readonly [BruteAct, number])[];
export const CAM = {
  minDist: 5,
  maxDist: 32,
  focusY: 2.6,
  /** idle seconds before the camera glides back to a three-quarter view */
  idle: 4,
  glidePhi: 1.33,
  glideDist: 13,
  /** yaw offset of the glide target from the boss heading */
  glideYaw: 0.75,
  /** glide rate 1/s (distance at half of it); focus follow rate 1/s; orbit damping; highest polar angle, rad */
  glideRate: 0.6,
  follow: 4,
  damping: 0.08,
  maxPolar: Math.PI * 0.49,
  /** opening offset from the boss's start */
  start: { x: 7.5, y: 3.4, z: 9.5 },
  /** shake (core createShake): decay 1/s, noise speed 1/s, offset m per unit amplitude */
  shake: { decay: 4.5, freq: 23, scale: 0.5 },
} as const;

/** Adaptive detail levels (packages/render autoQuality), full detail first: moon shadow map edge, px. */
export const DETAIL = [{ shadowMap: 4096 }, { shadowMap: 2048 }, { shadowMap: 1024 }] as const satisfies readonly {
  shadowMap: number;
}[];

/** Night stage (packages/render nightStage): a tight shadow box on the boss; colours are linear RGB. */
export const STAGE = {
  exposure: 1.2,
  fog: {
    color: [0.016, 0.022, 0.03],
    density: 0.019,
    falloff: 0.05,
    moonTint: [0.06, 0.09, 0.14],
    moonAmount: 0.5,
    moonPower: 6,
  },
  envIntensity: 1,
  hemi: { sky: [0.26, 0.33, 0.45], ground: [0.05, 0.035, 0.025], intensity: 0.9 },
  camera: { fov: 38, near: 0.1, far: 700 },
  moon: { dir: [-0.45, 0.55, -0.7], color: [0.62, 0.72, 0.95], intensity: 2.4, dist: 40 },
  shadow: { map: 4096, half: 13, far: 90, bias: -0.0003, normalBias: 0.035 },
  key: { color: [1.0, 0.6, 0.36], intensity: 0.6, offset: [8, 6, 10] },
  skyRadius: 400,
} as const satisfies NightStageOpts;
/** Post (packages/render gradedPipeline): bloom strength / radius / threshold, no split tint, darker corners. */
export const POST = {
  bloom: [0.6, 0.55, 0.9],
  saturation: 1,
  splitTint: false,
  vignette: 0.3,
  grain: 0.01,
} as const satisfies Omit<GradeOpts, 'time'>;
/** Without a first frame by then, the error overlay asks to reload, ms. */
export const LOAD_TIMEOUT_MS = 30_000;
