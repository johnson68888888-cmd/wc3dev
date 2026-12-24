// S03A, the star goddess: hovers, and conducts. Her hands draw the spell and the whole body follows a beat later.

import { table } from '../duty/keys.mjs';
import { goddess as body } from './body-lord.mjs';
import { BOOK_CLIPS } from './goddess-book.mjs';
import { drift, driftLoop, idle, LOOP, REST, UP } from './goddess-stand.mjs';
import { afloat, flinch, hung } from './shared.mjs';

/** One stroke of the brush, from between two fingers. */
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
    ...BOOK_CLIPS,
    { name: 'Arise', seconds: 2.4, loop: false, hits: [0.8], key: arise },
    { name: 'Change', seconds: 2.4, loop: false, key: change },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST) },
  ],
};
