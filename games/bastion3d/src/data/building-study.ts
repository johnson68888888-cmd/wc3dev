// The isolated art review uses simulation footprints and its own save slots, never the player's campaign.

import type { SpireKey } from './arcane-spires.ts';
import { BASINS, FOUNTAIN, STUDY_GEMS as G } from './building-flow.ts';
import type { BuildingKey } from './buildings.ts';
import type { NestKey } from './calamity-nests.ts';
import type { ColonyKey } from './horde-sites.ts';
import { PORT } from './shots.ts';
import type { MechKey } from './sky-grid.ts';

const env = (import.meta as { env?: { MODE: string; SSR: boolean } }).env;
export const BUILDING_STUDY = env?.MODE === 'buildings';
export const BUILDING_ASSETS = env?.SSR === false && env.MODE !== 'test';
export const CITY_WIDTH = BUILDING_STUDY ? 7 : 5;
export const CITY_SCALE = CITY_WIDTH / 7;
/** Distant structures switch together. The gap keeps a moving camera from toggling the detail level. */
const WORKS_LOD = { far: 106, near: 95, min: 0.75 } as const;
export const distantWorks = (distance: number, lod: number, wasFar: boolean): boolean =>
  distance >= (wasFar ? WORKS_LOD.near : WORKS_LOD.far) * Math.max(lod, WORKS_LOD.min);
/** Model metres to match metres: how far a building outgrew the ground its model was packed for. */
export const STUDY_SCALE = { cc: CITY_SCALE, hive: 10 / 6, nest: 7 / 5 } as const;
export const grownBy = (key: string): number =>
  Object.hasOwn(STUDY_SCALE, key) ? STUDY_SCALE[key as keyof typeof STUDY_SCALE] : 1;
// Tripo component cuts in source metres. Mounts use the five-cell command centre as their reference.
export const CITY_PARTS = {
  towers: { x: 1.64, z: -1.69, radius: 0.52, cut: 1.19, scale: 1.76, out: 1.17, base: 1.66, offset: -0.08 },
  crown: { x: 0, z: -0.32, radius: 0.97, cut: 1.17, scale: 1.49, out: 0, base: 2.46, offset: 0 },
};
export const STUDY_SLOT = BUILDING_STUDY ? 'bastion3d.buildings' : 'bastion3d';

// Local colour cues for stone, timber, bronze, cloth, ice, living tissue and luminous areas.
export type StudyKey = Exclude<BuildingKey, ColonyKey | MechKey | NestKey | SpireKey>;
/** Landmarks reuse the matching building finish and index LOD. Only the mine and lumber camp have ground props. */
export const LANDMARK_FINISH = {
  wreck: 'saw',
  mine: 'mercenaryCamp',
  lumber: 'saw',
  ruin: 'swall',
  beacon: 'dock',
  shrine: 'barracks',
  trap: 'wall',
  cache: 'mercenaryCamp',
  ruts: 'gate',
  tuft: 'saw',
} as const satisfies Record<string, BuildingKey>;
export const SITE_PROPS = {
  ruts: [0, 2.36],
  tuft: [
    [-1.86, 1.12],
    [-1.5, 1.7],
    [1.73, 1.54],
    [2, 0.8],
  ],
  height: 0.62,
} as const;
export const BUILDING_SURFACES = {
  cc: ['snow', 'none'],
  altar: ['bronze', 'sun'],
  house: ['clay', 'windows'],
  saw: ['wood', 'none'],
  dock: ['wood', 'beacon'],
  mercenaryCamp: ['cloth', 'none'],
  lordAltar: ['stone', 'none'],
  barracks: ['snow', 'none'],
  shop: ['cloth', 'windows'],
  well: ['stone', 'water'],
  gate: ['stone', 'none'],
  frost: ['stone', 'ice'],
  tower: ['stone', 'none'],
  warehouse: ['wood', 'none'],
  wall: ['wood', 'none'],
  swall: ['iron', 'none'],
  ballista: ['iron', 'none'],
  catapult: ['wood', 'none'],
  brazier: ['brass', 'fire'],
  hive: ['shell', 'heart'],
  nest: ['tissue', 'throat'],
  totem: ['shell', 'none'],
  pit: ['tissue', 'none'],
  spike: ['shell', 'none'],
  pool: ['tissue', 'acid'],
} as const satisfies Record<StudyKey, readonly [string, string]>;

export const STUDY_FINISH = {
  bury: -0.035,
  normal: 1.32,
  anisotropy: 8,
  relief: 1.38,
  luma: [0.28, 0.56, 0.16],
  ground: 0.48,
  sky: [0.61, 0.78, 1],
  key: [-0.48, 0.76, 0.44],
  glint: [1, 0.88, 0.64],
  sun: [2.8, 1.87, 0.67],
  magic: [0.015, 0.95, 0.82],
  venom: [1.1, 1.8, 0.025],
  blood: [1.05, 0.011, 0.005],
  flame: [2.1, 0.59, 0.045],
} as const;

// Held in a compact part of the opening plateau to keep both sides visible in the same match.
export const STUDY_CAMP = [
  ['altar', 6, 2],
  ['mercenaryCamp', 17, 1],
  ['lordAltar', 19, -7],
  ['warehouse', -14.5, 1.5],
  ['house', -5, 1],
  ['shop', -9, 1],
  ['barracks', 10.5, 0.5],
  ['well', -4.5, 5.5],
  ['brazier', 3, 5],
  ['saw', -10, -4],
  ['dock', 12, -4],
  ['gate', 2, -9],
  ['frost', -4, -8],
  ['tower', -6.5, -3.5],
  ['ballista', -9, 9],
  ['catapult', 9, 9],
  ['hive', 0.5, 14.5],
  ['nest', -6, 14],
  ['pool', 6.5, 14.5],
  ['totem', 14.5, 14.5],
  ['pit', 19.5, 14.5],
  ['spike', 10.5, 14.5],
] as const satisfies readonly (readonly [BuildingKey, number, number])[];

// Halo and particle sizes in metres. Zero particles gives a steady source without an orbit.
export type StudyEmitter = readonly [
  x: number,
  y: number,
  z: number,
  colour: readonly [number, number, number],
  diameter: number,
  radius: number,
  rise: number,
  count: number,
  kind?: 'spray' | 'smoke' | 'bubble' | 'tether',
];
const { well, altar, pool, pit } = BASINS;
const flue: StudyEmitter = [0.54, 2.68, -0.45, G.smoke, 0, 0.16, 1.75, 23, 'smoke'];
export const MILL_VENTS: readonly (readonly StudyEmitter[])[] = [
  [flue],
  [flue, [-0.32, 2.94, -0.71, G.smoke, 0, 0.13, 1.55, 16, 'smoke']],
];
const wick = (x: number, y: number, z: number): StudyEmitter => [x, y, z, G.glass, 0.245, 0, 0, 0];
export const STUDY_LIGHTS: Partial<Record<BuildingKey, readonly StudyEmitter[]>> = {
  lordAltar: [
    [0.04, 1.13, -0.8, [0.16, 1.55, 2.2], 1.25, 0.38, 0.62, 12, 'tether'],
    [0.04, 1.77, -0.8, [0.34, 1.42, 2.1], 0.7, 0, 0, 0, 'tether'],
    [0.04, 1.12, -0.8, [0.3, 1.55, 2.8], 0.44, 0.018, 0.76, 36, 'tether'],
  ],
  altar: [
    [0, 2.62, -0.11, STUDY_FINISH.sun, 0.82, 0.19, 0.34, 8],
    [altar.centre[0], altar.height + 0.025, altar.centre[1], STUDY_FINISH.magic, 0.94, 0.31, 0.96, 12],
    wick(-1.25, 0.61, -0.22),
    wick(1.11, 0.61, -0.16),
    wick(-0.92, 0.54, 0.36),
    wick(0.72, 0.54, 0.39),
    wick(-0.64, 0.74, -0.24),
    wick(0.46, 0.75, -0.22),
  ],
  well: [
    [well.centre[0], well.height, well.centre[1], [0.72, 1, 1.15], 0.31, FOUNTAIN.range, FOUNTAIN.spray, 24, 'spray'],
  ],
  ballista: [
    [G.crystal[0], G.crystal[1], 1.002, G.azure, 0.87, 0, 0, 0],
    [-0.59, 0.665, 0.949, G.azure, 0.36, 0, 0, 0],
    [0.56, 0.665, 0.96, G.azure, 0.36, 0, 0, 0],
  ],
  tower: [
    [0, 1.7, 0.665, G.lamp, 0.35, 0, 0, 0],
    [0, 2.45, 0.63, G.lamp, 0.35, 0, 0, 0],
  ],
  // The crown glows past its facets and sheds a few slow motes; the four set gems sit on the front and back faces.
  frost: [
    [...G.crown, G.ice, 1.9, 0.46, 0.55, 8],
    ...[-1, 1].flatMap((s): StudyEmitter[] => [
      [0, 0.94, s * 0.77, G.ice, 0.34, 0, 0, 0],
      [0, 2.9, s * 0.44, G.ice, 0.3, 0, 0, 0],
    ]),
  ],
  spike: [
    [G.venom[0], G.venom[1], 0.07, STUDY_FINISH.venom, 0.78, 0, 0, 0],
    [0, 0.226, 0.48, G.violet, 0.43, 0, 0, 0],
  ],
  warehouse: [
    [-0.64, 0.85, 0.86, [2.1, 0.99, 0.23], 0.38, 0, 0, 0],
    [0.38, 0.82, 0.91, [2.1, 0.99, 0.23], 0.38, 0, 0, 0],
  ],
  house: [[0.72, 2.94, 0.39, G.smoke, 0, 0.1, 1.5, 18, 'smoke']],
  saw: [[0.54, 2.14, -0.45, G.smoke, 0, 0.16, 1.75, 23, 'smoke']],
  shop: [
    [-0.51, 0.744, 1.04, G.glass, 0.31, 0, 0, 0],
    [-0.37, 0.74, 1.09, G.violet, 0.28, 0, 0, 0],
  ],
  totem: [
    [-0.14, 3.31, 0.9, STUDY_FINISH.blood, 0.36, 0, 0, 0],
    [0.11, 3.29, 0.86, STUDY_FINISH.blood, 0.36, 0, 0, 0],
    [-0.02, 2.88, 0.6, STUDY_FINISH.blood, 0.95, 0.4, 1.3, 12],
    [0, 0.2, 0.1, [0.39, 0.015, 0.035], 0.9, 0.7, 0.7, 9, 'smoke'],
  ],
  hive: [[0, 1.78 * STUDY_SCALE.hive, 1.08 * STUDY_SCALE.hive, STUDY_FINISH.blood, 6.1, 2.4, 4.1, 52]],
  pit: [
    [0, pit.height + 0.008, 0, [1.1, 0.08, 0.105], 0, 0.64, 0.067, 19, 'bubble'],
    [0, pit.height + 0.03, 0, [0.39, 0.015, 0.035], 0.95, 0.49, 0.4, 7, 'smoke'],
  ],
  nest: [[0, 0.78 * STUDY_SCALE.nest, 0.88 * STUDY_SCALE.nest, STUDY_FINISH.blood, 3, 1.5, 2.4, 23]],
  pool: [
    [pool.centre[0], pool.height + 0.045, pool.centre[1], STUDY_FINISH.venom, 1.95, 0.72, 0.87, 13],
    [pool.centre[0], pool.height, pool.centre[1], STUDY_FINISH.venom, 0, 0.75, 0.077, 24, 'bubble'],
  ],
  dock: [
    [
      PORT.x - 0.69 * PORT.scale,
      2.33 * PORT.scale,
      PORT.z + 0.27 * PORT.scale,
      STUDY_FINISH.flame,
      0.74 * PORT.scale,
      0.09 * PORT.scale,
      0.28 * PORT.scale,
      5,
    ],
  ],
};
export const STUDY_SPARKS = { capacity: 4096, diameter: 0.063, fade: 0.28, rate: 0.34 } as const;

// Orbit distance and forward offset leave space below the subject for the HUD.
export const STUDY_CAMERAS: Partial<Record<BuildingKey, readonly [number, number]>> = {
  lordAltar: [14, -0.3],
  mercenaryCamp: [10, -0.2],
  well: [5.45, 0.21],
  altar: [7.65, -0.52],
  pool: [8.4, 0.15],
  ballista: [6.8, 0.06],
  gate: [8.9, -0.42],
  frost: [13.3, -0.78],
  tower: [10.8, -0.68],
  totem: [8.2, -0.15],
  pit: [7, 0.15],
  spike: [7.8, -0.15],
  warehouse: [9, -0.3],
  house: [10, -0.47],
  shop: [8.8, -0.1],
};
