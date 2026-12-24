// S07, the empress of the eclipse: she never hurries. Every gesture is an order, and the weight of it comes down after.

import { table } from '../duty/keys.mjs';
import { breathe } from '../tide/steps.mjs';
import { empress as body } from './body-empress.mjs';
import { idle, LOOP, REST, WALK, walk, walkLoop } from './empress-stand.mjs';
import { collapse, dying, flinch } from './shared.mjs';

Object.assign(WALK, { turn: 7, lean: 0, wide: -0.06, toes: 4 });
/** Draws a line of sunlight with two fingers, from her left shoulder out to the right. */
const LINE = 0.5;
const line = table(REST, [
  [0, REST],
  [
    0.3,
    {
      hip: [-0.02, -0.05, -0.03],
      hips: [0, 24, 0],
      chest: [-2, 24, 2],
      head: [2, -42, 0],
      handR: [0.22, 0.1, -0.3],
      poleR: [0.1, -0.5, 1],
      wristR: [0, 0, 0],
      curlR: [0.35],
      handL: [-0.06, -0.38, 0.24],
      wristL: [0, 0, 10],
    },
  ],
  [0.42, { hips: [0, 28, 0], chest: [-4, 28, 2], handR: [0.18, 0.13, -0.33] }],
  [
    LINE,
    {
      hip: [0.06, -0.06, 0.02],
      hips: [2, -10, 0],
      chest: [6, -16, 0],
      head: [-2, 26, 0],
      clavR: [2, 8],
      handR: [0.49, 0.06, 0.26],
      wristR: [0, 0, -10],
      curlR: [0],
      footL: [0.18, 0, -0.03, 0, 4],
    },
  ],
  [0.66, { handR: [0.3, 0.04, 0.44], chest: [6, -24, 0], hips: [2, -18, 0], head: [0, 40, 0] }],
  [1.25, REST],
]);
/** An open hand, a closing fist: everything in reach is dragged to it. */
const PULL = [0.6, 1.15];
const pull = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [0.06, -0.04, 0],
      hips: [4, -20, 0],
      chest: [4, -24, 0],
      head: [-2, 40, 0],
      handR: [0.46, 0.12, 0.2],
      poleR: [-0.2, -0.8, 0.5],
      wristR: [0, 0, -40],
      curlR: [0],
      footL: [0.2, 0, -0.03, 0, 4],
    },
  ],
  [PULL[0], { handR: [0.5, 0.1, 0.16], curlR: [0.2] }],
  [0.85, { curlR: [1], wristR: [0, 0, 0], handR: [0.46, 0.08, 0.14] }],
  [
    PULL[1],
    {
      hip: [-0.1, -0.1, 0],
      hips: [-4, 6, 0],
      chest: [-12, 4, 0],
      head: [8, -10, 0],
      handR: [0.12, -0.2, 0.2],
      poleR: [-0.9, -0.2, 0.5],
      footL: [0.2, 0, -0.03, 10, 4],
      footR: [-0.14, 0, 0, 0, 16],
    },
  ],
  [1.4, { hip: [-0.08, -0.08, 0], handR: [0.1, -0.24, 0.2] }],
  [1.9, REST],
]);
/** Both arms part as if tearing cloth: the ground opens along the line between them. */
const RIFT = 0.82;
const rift = table(REST, [
  [0, REST],
  [
    0.45,
    {
      hip: [-0.03, 0.02, 0],
      hips: [-2, 0, 0],
      chest: [-8, 0, 0],
      head: [2, 0, 0],
      handR: [0.38, 0.26, -0.16],
      handL: [0.38, 0.26, -0.16],
      poleR: [-0.1, -0.5, 1],
      poleL: [-0.1, -0.5, 1],
      wristR: [0, 0, 0],
      wristL: [0, 0, 0],
      curlR: [0.7],
      curlL: [0.7],
    },
  ],
  [0.68, { handR: [0.34, 0.3, -0.18], handL: [0.34, 0.3, -0.18], chest: [-12, 0, 0], hip: [-0.05, 0.03, 0] }],
  [
    RIFT,
    {
      hip: [0.08, -0.12, 0],
      hips: [8, 0, 0],
      chest: [18, 0, 0],
      head: [-14, 0, 0],
      handR: [0.22, -0.2, 0.44],
      handL: [0.22, -0.2, 0.44],
      wristR: [0, 0, 20],
      wristL: [0, 0, 20],
      footL: [0.24, 0, -0.02, 0, 4],
      footR: [-0.14, 0, 0, -22, 14],
    },
  ],
  [1.1, { handR: [0.14, -0.28, 0.42], handL: [0.14, -0.28, 0.42], chest: [14, 0, 0], curlR: [0.4], curlL: [0.4] }],
  [1.8, REST],
]);
/** The black sun. Calls it up, holds the sky on one palm, one breath of nothing, and presses it down. */
const SUN = 2.5;
const lifted = (up) => ({ footR: [-0.04, up, -0.05, -42, 5], footL: [-0.16, up + 0.12, -0.05, -56, 5] });
const sunfall = table(REST, [
  [0, REST],
  [
    0.45,
    {
      hip: [-0.03, -0.1, 0],
      hips: [6, 0, 0],
      chest: [16, 0, 0],
      head: [8, 0, 0],
      handR: [0.24, -0.42, 0.14],
      handL: [0.24, -0.42, 0.14],
      poleL: [-0.7, -0.4, 0.6],
      wristR: [0, 0, -60],
      wristL: [0, 0, -60],
      curlR: [0],
      curlL: [0],
    },
  ],
  [
    0.95,
    {
      hip: [0, 0.34, 0],
      hips: [-4, 0, 0],
      chest: [-16, 0, 0],
      head: [-16, 0, 0],
      handR: [0.12, 0.34, 0.36],
      handL: [0.12, 0.34, 0.36],
      poleR: [-0.4, -0.5, 0.8],
      poleL: [-0.4, -0.5, 0.8],
      wristR: [0, 0, -40],
      wristL: [0, 0, -40],
      ...lifted(0.36),
    },
  ],
  [
    2.1,
    {
      hip: [0, 0.62, 0],
      chest: [-24, -4, 0],
      head: [-24, 4, 0],
      handR: [0.04, 0.55, 0.1],
      handL: [0.0, 0.1, 0.44],
      wristL: [0, 0, 0],
      ...lifted(0.64),
    },
  ],
  // the hush: only the arm rises that last hand's breadth, and she looks down at them
  [
    2.36,
    {
      hip: [-0.02, 0.68, 0],
      hips: [-6, -8, 0],
      chest: [-24, -10, 0],
      head: [16, 16, 0],
      handR: [-0.06, 0.56, 0.1],
      ...lifted(0.7),
    },
  ],
  [
    SUN,
    {
      hip: [0.1, 0.42, 0],
      hips: [12, 8, 0],
      waist: [6, 0, 0],
      chest: [28, 10, 0],
      head: [-14, -14, 0],
      handR: [0.46, -0.24, 0.1],
      wristR: [0, 0, -76],
      handL: [-0.22, 0.08, 0.42],
      footR: [-0.2, 0.46, -0.05, -44, 5],
      footL: [-0.36, 0.62, -0.05, -60, 5],
    },
  ],
  [2.66, { hip: [0.12, 0.34, 0], chest: [32, 12, 0], handR: [0.44, -0.34, 0.1] }],
  [3.2, { hip: [0.06, 0.24, 0], chest: [14, 4, 0], head: [0, 0, 0], handR: [0.4, -0.3, 0.16], ...lifted(0.26) }],
  [
    3.8,
    {
      hip: [0, -0.06, 0],
      hips: [2, -4, 0],
      chest: [4, -2, 0],
      head: [2, 8, 0],
      footR: [-0.06, 0, -0.02, 0, 10],
      footL: [0.06, 0, -0.03, 0, 4],
    },
  ],
  [4.3, REST],
]);
/** The sun opens behind her while she is still falling; she lands on it and is crowned. */
const arise = table(REST, [
  [
    0,
    {
      hip: [0, 0.9, 0],
      hips: [6, 0, 0],
      waist: [10, 0, 0],
      chest: [30, 0, 0],
      head: [34, 0, 0],
      handR: [0.26, -0.1, -0.22],
      handL: [0.26, -0.04, -0.22],
      poleL: [-0.5, -0.5, 0.8],
      wristL: [0, 0, 0],
      wristR: [0, 0, 0],
      curlR: [0.4],
      curlL: [0.4],
      ...lifted(0.94),
    },
  ],
  [0.6, { chest: [34, 0, 0], head: [38, 0, 0] }],
  [
    0.95,
    {
      hip: [0, 0.94, 0],
      hips: [-6, 0, 0],
      waist: [-2, 0, 0],
      chest: [-24, 0, 0],
      head: [-10, 0, 0],
      handR: [-0.06, 0.12, 0.46],
      handL: [-0.06, 0.12, 0.46],
      curlR: [0],
      curlL: [0],
      ...lifted(0.98),
    },
  ],
  [1.5, { hip: [0, 0.8, 0], chest: [-14, 0, 0], ...lifted(0.84) }],
  [
    1.8,
    {
      hip: [0, -0.2, 0],
      hips: [8, 0, 0],
      chest: [16, 0, 0],
      head: [12, 0, 0],
      handR: [0.1, -0.34, 0.38],
      handL: [0.1, -0.34, 0.38],
      footR: [-0.12, 0, -0.01, -14, 12],
      footL: [0.14, 0, -0.02, 0, 4],
    },
  ],
  [2.0, { hip: [0, -0.22, 0], head: [16, 0, 0] }],
  [2.8, REST],
]);
export const empress = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 3.2, 0.8) },
    { name: 'Walk', seconds: walkLoop, loop: true, stride: WALK.stride, key: (t) => walk(t / walkLoop) },
    { name: 'Attack', seconds: 1.25, loop: false, hits: [LINE], key: line },
    { name: 'Pull', seconds: 1.9, loop: false, hits: PULL, key: pull },
    { name: 'Rift', seconds: 1.8, loop: false, hits: [RIFT], key: rift },
    { name: 'Ultimate', seconds: 4.3, loop: false, hits: [SUN], key: sunfall },
    { name: 'Arise', seconds: 2.8, loop: false, hits: [0.95, 1.8], key: arise },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST, 0.6) },
    dying(collapse(REST)),
  ],
};
