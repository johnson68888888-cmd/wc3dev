// S03A, the star goddess: hovers, and conducts. Her hands draw the spell and the whole body follows a beat later.

import { table } from '../duty/keys.mjs';
import { goddess as body } from './body-lord.mjs';
import { drift, driftLoop, idle, LOOP, REST, UP } from './goddess-stand.mjs';
import { afloat, flinch, hung } from './shared.mjs';

/** Turns a page: the leaf flies from between two fingers. */
const PAGE = 0.46;
const page = table(REST, [
  [0, REST],
  [
    0.24,
    {
      hips: [0, 16, 0],
      chest: [-6, 14, 0],
      head: [6, -26, 0],
      handL: [0.34, 0.0, -0.18],
      poleL: [-0.2, -0.5, 1],
      wristL: [0, 0, 30],
      curlL: [0.45],
      handR: [0.3, -0.02, 0.08],
    },
  ],
  [0.36, { handL: [0.3, 0.04, -0.24], hips: [0, 20, 0], chest: [-7, 18, 0] }],
  [
    PAGE,
    {
      hip: [0.06, UP, 0],
      hips: [4, -14, 0],
      chest: [4, -20, 0],
      head: [0, 30, 0],
      clavL: [2, 8],
      handL: [0.5, 0.02, 0.24],
      wristL: [0, 0, -30],
      curlL: [0.05],
      handR: [0.24, -0.16, 0.18],
    },
  ],
  [0.62, { handL: [0.42, -0.02, 0.36], chest: [4, -26, 0], hips: [4, -18, 0] }],
  [1.1, REST],
]);
/** Lays the frost road: draws up, then sweeps the arm down along it. */
const ROAD = 0.72;
const road = table(REST, [
  [0, REST],
  [
    0.42,
    {
      hip: [-0.05, UP + 0.12, 0],
      hips: [-6, -18, 0],
      chest: [-14, -16, 0],
      head: [-4, 30, 0],
      handL: [0.1, 0.5, 0.16],
      poleL: [-0.2, -0.4, 1],
      wristL: [0, 0, -40],
      curlL: [0],
      footR: [-0.05, UP + 0.12, -0.05, -40, 5],
      footL: [-0.2, UP + 0.24, -0.05, -56, 5],
    },
  ],
  [0.58, { handL: [0.04, 0.53, 0.18], chest: [-17, -20, 0], hip: [-0.06, UP + 0.14, 0] }],
  [
    ROAD,
    {
      hip: [0.1, UP - 0.05, 0],
      hips: [12, 10, 0],
      waist: [6, 0, 0],
      chest: [22, 12, 0],
      head: [-18, -18, 0],
      handL: [0.48, -0.24, 0.02],
      wristL: [0, 0, -50],
      handR: [0.2, 0.06, 0.32],
      footR: [-0.16, UP - 0.02, -0.05, -40, 5],
      footL: [-0.34, UP + 0.14, -0.05, -58, 5],
    },
  ],
  [1.0, { handL: [0.46, -0.28, 0.04], chest: [18, 10, 0], hips: [9, 8, 0] }],
  [1.6, REST],
]);
/** Writes three signs in the air, one hand after the other, and sets the bolts free by closing the book. */
const SIGNS = [0.35, 0.55, 0.75];
const signs = table(REST, [
  [0, REST],
  [
    SIGNS[0] - 0.1,
    {
      handL: [0.36, 0.26, 0.26],
      poleL: [-0.2, -0.6, 0.8],
      wristL: [0, 0, -30],
      curlL: [0.4],
      head: [0, -14, 0],
      chest: [-4, 10, 0],
    },
  ],
  [SIGNS[0], { handL: [0.44, 0.08, 0.3], curlL: [0], chest: [0, 14, 0] }],
  [SIGNS[1], { handL: [0.42, 0.3, -0.02], chest: [-6, -6, 0], head: [-6, 6, 0], hips: [2, -2, 0] }],
  [SIGNS[2], { handL: [0.5, 0.04, -0.12], chest: [2, -20, 0], head: [2, 24, 0], hips: [3, -14, 0] }],
  [0.95, { handL: [0.3, 0.06, 0.02], handR: [0.32, -0.04, 0], chest: [-8, 0, 0], head: [-6, 2, 0] }],
  [
    1.05,
    {
      handL: [0.36, 0.0, -0.1],
      handR: [0.36, -0.08, -0.08],
      curlL: [0.1],
      chest: [6, 0, 0],
      hip: [0.05, UP - 0.03, 0],
    },
  ],
  [1.6, REST],
]);
/** Six beats of the river of stars; each beat is another gesture, larger than the last, the sixth brings it down. */
const VERSE = [0.8, 1.15, 1.5, 1.85, 2.2, 2.95];
const beat = (t, left, right, yaw, lean) => [
  t,
  {
    handL: left,
    handR: right,
    hips: [lean / 3, yaw * 0.6, 0],
    chest: [lean, yaw, 0],
    head: [-lean * 0.6, -yaw * 1.2, 0],
    curlL: [0],
    curlR: [0],
  },
];
const verse = table(REST, [
  [0, REST],
  [
    0.55,
    {
      hip: [-0.03, UP + 0.2, 0],
      hips: [-4, 0, 0],
      chest: [-12, 0, 0],
      head: [-10, 0, 0],
      handL: [0.2, 0.1, 0.42],
      handR: [0.2, 0.1, 0.42],
      poleL: [-0.4, -0.6, 0.8],
      poleR: [-0.4, -0.6, 0.8],
      wristL: [0, 0, -30],
      wristR: [-20, 0, -30],
      curlL: [0],
      curlR: [0],
      ...hung(UP + 0.2),
    },
  ],
  beat(VERSE[0], [0.46, 0.0, 0.1], [0.05, 0.24, 0.42], -20, 4),
  beat(VERSE[1], [0.05, 0.26, 0.42], [0.46, 0.0, 0.1], 20, 4),
  beat(VERSE[2], [0.46, 0.14, 0.0], [0.0, 0.34, 0.38], -26, 2),
  beat(VERSE[3], [0.0, 0.36, 0.38], [0.46, 0.14, 0.0], 26, 2),
  beat(VERSE[4], [0.42, 0.22, 0.26], [0.42, 0.22, 0.26], 0, 4),
  [
    2.5,
    {
      hip: [-0.04, UP + 0.34, 0],
      hips: [-6, 0, 0],
      chest: [-20, 0, 0],
      head: [-14, 0, 0],
      handL: [0.06, 0.52, 0.12],
      handR: [0.06, 0.52, 0.12],
      ...hung(UP + 0.34),
    },
  ],
  [
    2.78,
    {
      hip: [-0.05, UP + 0.4, 0],
      chest: [-24, 0, 0],
      handL: [0.0, 0.54, 0.1],
      handR: [0.0, 0.54, 0.1],
      ...hung(UP + 0.4),
    },
  ],
  [
    VERSE[5],
    {
      hip: [0.08, UP + 0.02, 0],
      hips: [12, 0, 0],
      chest: [24, 0, 0],
      head: [-22, 0, 0],
      handL: [0.46, -0.22, 0.18],
      handR: [0.46, -0.22, 0.18],
      wristL: [0, 0, -50],
      wristR: [0, 0, -50],
      footR: [-0.2, UP + 0.05, -0.05, -40, 5],
      footL: [-0.34, UP + 0.18, -0.05, -56, 5],
    },
  ],
  [3.35, { chest: [18, 0, 0], handL: [0.42, -0.3, 0.26], handR: [0.42, -0.3, 0.26] }],
  [4.0, REST],
]);
/** Out of the witch's light: curled up in the air, she opens like a star. */
const arise = table(REST, [
  [
    0,
    {
      hip: [0, 0.62, 0],
      hips: [14, 0, 0],
      waist: [14, 0, 0],
      chest: [34, 0, 0],
      head: [34, 0, 0],
      handR: [0.24, -0.14, -0.2],
      handL: [0.24, -0.08, -0.2],
      wristR: [0, 0, 0],
      curlR: [0.5],
      curlL: [0.5],
      footR: [0.0, 0.86, -0.07, -50, 5],
      footL: [-0.08, 0.92, -0.07, -56, 5],
    },
  ],
  [0.45, { chest: [38, 0, 0] }],
  [
    0.8,
    {
      hip: [0, 0.66, 0],
      hips: [-8, 0, 0],
      waist: [-4, 0, 0],
      chest: [-26, 0, 0],
      head: [-18, 0, 0],
      handR: [0.0, 0.18, 0.46],
      handL: [0.0, 0.18, 0.46],
      wristR: [-20, 0, -20],
      wristL: [0, 0, -20],
      curlR: [0],
      curlL: [0],
      ...hung(0.66),
    },
  ],
  [1.5, { hip: [0, 0.5, 0], chest: [-18, 0, 0], head: [-6, 0, 0], ...hung(0.5) }],
  [2.4, REST],
]);
/** The book burns out: a hand to the breast, the stars go dark one after the other, the sun behind her opens. */
const change = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [-0.06, UP - 0.04, 0],
      hips: [8, 0, 0],
      chest: [22, -8, 0],
      head: [20, 0, 0],
      handL: [0.22, -0.1, -0.14],
      curlL: [0.8],
      wristL: [0, 0, 0],
      handR: [0.44, 0.06, 0.2],
      wristR: [-20, 0, -30],
    },
  ],
  [
    1.0,
    {
      chest: [30, 6, 0],
      head: [28, -6, 0],
      hip: [-0.06, UP + 0.05, 0],
      ...hung(UP + 0.05),
      handR: [0.24, -0.1, -0.12],
      curlR: [0.8],
    },
  ],
  [
    1.35,
    {
      hip: [0, 0.7, 0],
      hips: [-6, 0, 0],
      chest: [-28, 0, 0],
      head: [-26, 0, 0],
      handR: [-0.06, 0.06, 0.46],
      handL: [-0.06, 0.06, 0.46],
      wristL: [0, 0, 20],
      wristR: [0, 0, 20],
      curlR: [0],
      curlL: [0],
      ...hung(0.7),
    },
  ],
  [2.4, { hip: [0, 0.86, 0], ...hung(0.86) }],
]);
export const goddess = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => afloat(idle(t), t, 3) },
    { name: 'Walk', seconds: driftLoop, loop: true, stride: 6.5, key: drift },
    { name: 'Attack', seconds: 1.1, loop: false, hits: [PAGE], key: page },
    { name: 'Road', seconds: 1.6, loop: false, hits: [ROAD], key: road },
    { name: 'Signs', seconds: 1.6, loop: false, hits: SIGNS, key: signs },
    { name: 'Ultimate', seconds: 4, loop: false, hits: VERSE, key: verse },
    { name: 'Arise', seconds: 2.4, loop: false, hits: [0.8], key: arise },
    { name: 'Change', seconds: 2.4, loop: false, key: change },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST) },
  ],
};
