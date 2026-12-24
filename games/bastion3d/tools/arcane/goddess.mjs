// S03A, the star goddess: hovers, and conducts. Her hands draw the spell and the whole body follows a beat later.

import { table } from '../duty/keys.mjs';
import { goddess as body } from './body-lord.mjs';
import { BOOK_CLIPS } from './goddess-book.mjs';
import { drift, driftLoop, idle, LOOP, REST, UP } from './goddess-stand.mjs';
import { afloat, between, flinch, hung } from './shared.mjs';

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
/** Out of the witch's light: she draws all of it in to her breast and opens like a star. */
const OPENS = 0.55;
const arise = table(REST, [
  [0, between(0.4)],
  [
    0.32,
    {
      hip: [0, 0.48, 0],
      hips: [4, 0, 0],
      waist: [4, 0, 0],
      chest: [16, 0, 0],
      head: [18, 0, 0],
      handR: [0.24, -0.08, -0.1],
      handL: [0.24, -0.04, -0.1],
      curlR: [0.5],
      curlL: [0.5],
      ...hung(0.48),
    },
  ],
  [OPENS, { ...between(0.52), handR: [0, 0.2, 0.46], handL: [0, 0.2, 0.46], curlR: [0], curlL: [0] }],
  [1.1, { hip: [0, 0.36, 0], chest: [-14, 0, 0], head: [-6, 0, 0], ...hung(0.36) }],
  [1.9, REST],
]);
/** The book burns out: a hand to the breast, the stars go dark one after the other, the sun behind her opens. */
const change = table(REST, [
  [0, REST],
  [
    0.34,
    {
      hip: [-0.05, UP - 0.05, 0],
      hips: [6, 0, 0],
      chest: [18, -6, 0],
      head: [16, 0, 0],
      handL: [0.24, -0.08, -0.1],
      curlL: [0.7],
      wristL: [0, 0, 0],
      handR: [0.26, -0.06, -0.06],
      wristR: [0, 0, 0],
      curlR: [0.7],
      ...hung(UP - 0.05),
    },
  ],
  [0.95, between(0.38)],
  [1.7, between(0.6)],
]);
export const goddess = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => afloat(idle(t), t, 3) },
    { name: 'Walk', seconds: driftLoop, loop: true, stride: 6.5, key: drift },
    { name: 'Attack', seconds: 1.1, loop: false, hits: [PAGE], key: page },
    ...BOOK_CLIPS,
    { name: 'Arise', seconds: 1.9, loop: false, hits: [OPENS], key: arise },
    { name: 'Change', seconds: 1.7, loop: false, key: change },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST) },
  ],
};
