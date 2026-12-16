// The isolated art review uses simulation footprints and its own save slots, never the player's campaign.
import type { BuildingKey } from './buildings.ts';

export const BUILDING_STUDY = (import.meta as { env?: { MODE: string } }).env?.MODE === 'buildings';
export const STUDY_SLOT = BUILDING_STUDY ? 'bastion3d.buildings' : 'bastion3d';

// Local colour cues for stone, timber, bronze, cloth, ice, living tissue and luminous areas.
export const BUILDING_SURFACES = {
  cc: ['snow', 'none'],
  altar: ['bronze', 'sun'],
  house: ['clay', 'windows'],
  saw: ['wood', 'none'],
  dock: ['wood', 'beacon'],
  barracks: ['snow', 'none'],
  shop: ['cloth', 'windows'],
  well: ['stone', 'water'],
  tower: ['stone', 'none'],
  lookout: ['brass', 'none'],
  wall: ['wood', 'none'],
  swall: ['iron', 'none'],
  ballista: ['iron', 'ice'],
  catapult: ['wood', 'none'],
  oil: ['paint', 'none'],
  brazier: ['brass', 'fire'],
  hive: ['shell', 'heart'],
  nest: ['tissue', 'throat'],
  spike: ['shell', 'venom'],
  pool: ['tissue', 'acid'],
} as const satisfies Record<BuildingKey, readonly [string, string]>;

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
  ice: [0.04, 0.5, 2.2],
  venom: [1.1, 1.8, 0.025],
  blood: [1.05, 0.011, 0.005],
  flame: [2.1, 0.59, 0.045],
} as const;

// Held in a compact part of the opening plateau to keep both sides visible in the same match.
export const STUDY_CAMP = [
  ['altar', 6, 2],
  ['house', -5, 1],
  ['shop', -9, 1],
  ['barracks', 10.5, 0.5],
  ['well', -4.5, 5.5],
  ['brazier', 3, 5],
  ['oil', -8, 5],
  ['saw', -10, -4],
  ['dock', 12, -4],
  ['tower', -6.5, -3.5],
  ['lookout', 6.5, -3.5],
  ['ballista', -9, 9],
  ['catapult', 9, 9],
  ['hive', 0.5, 14.5],
  ['nest', -6, 14],
  ['pool', 6.5, 14.5],
  ['spike', 10.5, 14.5],
] as const satisfies readonly (readonly [BuildingKey, number, number])[];

// Offset, colour, diameter of the luminous haze, radius, rise and number of orbiting sparks.
export type StudyEmitter = readonly [
  number,
  number,
  number,
  readonly [number, number, number],
  number,
  number,
  number,
  number,
];
export const STUDY_LIGHTS: Partial<Record<BuildingKey, readonly StudyEmitter[]>> = {
  altar: [
    [0, 2.62, -0.11, STUDY_FINISH.sun, 0.82, 0.19, 0.34, 8],
    [0, 0.47, 0.33, STUDY_FINISH.magic, 1.23, 0.34, 1.08, 16],
  ],
  well: [[0, 0.86, 0, STUDY_FINISH.magic, 1.24, 0.44, 0.54, 11]],
  hive: [[0, 1.78, 1.08, STUDY_FINISH.blood, 3.7, 1.5, 2.54, 52]],
  nest: [[0, 0.78, 0.88, STUDY_FINISH.blood, 2.15, 1.1, 1.72, 23]],
  pool: [[0, 1.08, 0, STUDY_FINISH.venom, 2.57, 0.79, 1.22, 26]],
  dock: [[-0.69, 2.33, 0.27, STUDY_FINISH.flame, 0.74, 0.09, 0.28, 5]],
};
export const STUDY_SPARKS = { capacity: 4096, diameter: 0.063, fade: 0.28, rate: 0.34 } as const;
