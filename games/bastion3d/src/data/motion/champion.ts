// 17. The champion holds a ceremonial salute, draws the right fist to the ear and drives it down diagonally.
import { ZOMBIE } from '../zombies.ts';
import type { Routine } from './tracks.ts';

const hit = ZOMBIE.hitAt;
export const CHAMPION_ACT = {
  seconds: 6.4,
  rest: {
    lean: -0.035,
    headX: -0.06,
    twist: -0.14,
    headY: 0.13,
    armL: -0.18,
    armR: -0.43,
    armLz: 0.26,
    armRz: -0.15,
    armRy: 0.44,
    elbowR: -1.5,
    elbowL: -0.42,
    kneeL: 0.12,
    kneeR: 0.13,
    legL: -0.09,
    hipY: -0.01,
  },
  idle: [
    [0.22, { lean: -0.085, armR: -0.68, elbowR: -1.61, armRy: 0.57, headY: 0.34, hipX: 0.012 }],
    [0.46, { lean: -0.01, armR: -0.11, elbowR: -0.49, armRy: 0.08, headX: -0.09, twist: 0.08, headY: -0.22 }],
    [
      0.72,
      {
        lean: 0.03,
        armL: -0.54,
        armLz: 0.39,
        armRy: 0.16,
        armR: -0.21,
        elbowR: -0.52,
        headY: -0.41,
        twist: 0.13,
        hipX: -0.038,
      },
    ],
    [0.89, { armR: -0.36, elbowR: -1.21, headY: 0.08, hipX: -0.023 }],
  ],
  attack: [
    [0.19, { lean: 0.09, armL: -1.06, armR: -0.93, armRy: 0.09, armRz: -0.43, twist: -0.41, headY: 0.4 }],
    [
      0.42,
      {
        lean: -0.15,
        armR: -2.59,
        armRy: 0.03,
        armRz: -0.58,
        elbowR: -0.8,
        armL: -1.36,
        twist: -0.58,
        headY: 0.56,
        headX: 0.21,
        roll: 0.12,
      },
    ],
    [
      hit,
      {
        lean: 0.35,
        armR: -1.92,
        armRy: 0.19,
        armRz: -0.06,
        elbowR: -0.14,
        armL: 0.1,
        twist: 0.37,
        headY: -0.32,
        headX: -0.29,
        legL: -0.35,
        kneeL: 0.38,
        hipY: -0.056,
      },
    ],
    [
      0.67,
      {
        lean: 0.41,
        armR: -0.96,
        elbowR: -0.31,
        armL: 0.38,
        twist: 0.63,
        headY: -0.52,
        headX: -0.27,
        roll: -0.13,
        hipY: -0.051,
      },
    ],
    [0.84, { lean: 0.14, twist: 0.17, armR: -0.36, elbowR: -0.64, armL: -0.37, headY: -0.21 }],
  ],
} as const satisfies Routine;
