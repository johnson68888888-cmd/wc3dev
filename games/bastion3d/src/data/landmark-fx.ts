// Light anchors in the landmark and neutral camp models, in metres from each ground origin.
import { BASINS, BEACON_FIRE, STUDY_GEMS as G, SHRINE_FALL } from './building-flow.ts';
import { STUDY_FINISH, type StudyEmitter } from './building-study.ts';
import { CAMP_LOOK } from './view.ts';

const { shrine } = BASINS;
const gilt = [1.55, 0.78, 0.115] as const;
export const LANDMARK_LIGHTS = {
  cache: [[0.185, 1.043, 0.505, [2.8, 0.058, 0.027], 0.395, 0, 0, 0]],
  shrine: [
    [
      shrine.centre[0],
      shrine.height + 0.026,
      shrine.centre[1],
      [0.39, 1.18, 1.34],
      0.59,
      SHRINE_FALL.range,
      SHRINE_FALL.spray,
      31,
      'spray',
    ],
    [-1.204, 1.51, 0.601, gilt, 0.49, 0, 0, 0],
    [1.213, 1.504, 0.602, gilt, 0.49, 0, 0, 0],
    [-1.045, 1.64, -0.607, gilt, 0.49, 0, 0, 0],
    [1.063, 1.635, -0.588, gilt, 0.49, 0, 0, 0],
  ],
  beacon: [
    [0, BEACON_FIRE.height + 0.38, 0, G.smoke, 0, 0.19, 1.63, 12, 'smoke'],
    [0, BEACON_FIRE.height + 0.08, 0, STUDY_FINISH.flame, 1.08, 0.44, 0.94, 9],
  ],
} as const satisfies Record<string, readonly StudyEmitter[]>;
export const CAMP_LIGHTS = [
  [[0, 0.52, CAMP_LOOK.flame.z, G.smoke, 0, 0.15, 1.05, 9, 'smoke']],
  [[0, 2.06, CAMP_LOOK.totemZ + 0.25, [1.32, 0.083, 0.015], 0.72, 0.26, 0.5, 4]],
  [[0.415, 0.775, CAMP_LOOK.altarZ + 0.31, [2.65, 0.022, 0.18], 0.83, 0.22, 0.63, 7]],
] as const satisfies readonly (readonly StudyEmitter[])[];
