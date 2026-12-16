// 10. A dragging left shoulder. The sound catches his head before the right arm reaches.
import { ZOMBIE } from '../zombies.ts';
import type { Routine } from './tracks.ts';

const hit = ZOMBIE.hitAt;
export const WALKER_ACT = {
  seconds: 5.6,
  rest: {
    lean: 0.21,
    roll: 0.07,
    headX: -0.11,
    headY: 0.12,
    armL: -0.12,
    armR: -0.66,
    elbowL: -0.18,
    elbowR: -0.61,
    armLz: 0.09,
    armRz: -0.09,
    kneeL: 0.14,
    kneeR: 0.09,
    legL: -0.09,
  },
  idle: [
    [0.21, { hipX: 0.026, lean: 0.28, roll: 0.13, armR: -0.89, headX: 0.09, elbowR: -0.38 }],
    [0.38, { hipX: 0.028, lean: 0.25, armR: -0.79, headX: -0.24, headY: -0.42 }],
    [0.56, { twist: -0.21, hipX: -0.02, armL: -0.32, headY: -0.24, headX: -0.14, roll: -0.05 }],
    [0.82, { twist: 0.05, armL: 0.03, armR: -0.55, headX: 0.02, headY: 0.33 }],
  ],
  attack: [
    [0.2, { lean: 0.3, armL: -0.78, armR: -0.35, twist: 0.11, kneeL: 0.21 }],
    [
      0.4,
      { lean: -0.06, armR: -2.06, armRz: -0.58, elbowR: -1.13, armL: -0.99, twist: -0.43, headY: 0.38, headX: 0.14 },
    ],
    [
      hit,
      {
        lean: 0.44,
        armR: -1.91,
        armRy: 0.27,
        elbowR: -0.12,
        armL: -0.13,
        twist: 0.28,
        headY: -0.24,
        headX: -0.29,
        legL: -0.31,
        kneeL: 0.33,
        hipY: -0.044,
      },
    ],
    [
      0.66,
      {
        lean: 0.51,
        armR: -0.92,
        armRy: 0.49,
        elbowR: -0.36,
        twist: 0.47,
        armL: 0.17,
        headX: -0.24,
        hipY: -0.048,
        kneeL: 0.36,
      },
    ],
    [0.83, { lean: 0.35, roll: -0.13, twist: 0.18, armR: -0.2, headY: -0.2 }],
  ],
} as const satisfies Routine;
