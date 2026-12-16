// 16. The elite watches over one shoulder, feints high and cuts across the body with the other arm.
import { ZOMBIE } from '../zombies.ts';
import type { Routine } from './tracks.ts';

const hit = ZOMBIE.hitAt;
export const NIGHT_ACT = {
  seconds: 4.8,
  rest: {
    lean: 0.15,
    twist: -0.34,
    headY: 0.35,
    headX: -0.21,
    armL: -0.93,
    armR: 0.17,
    armLz: 0.14,
    armRz: -0.36,
    elbowL: -0.6,
    elbowR: -0.99,
    kneeL: 0.32,
    kneeR: 0.28,
    legL: -0.34,
    legR: 0.08,
    hipY: -0.045,
  },
  idle: [
    [0.22, { lean: 0.11, armL: -1.1, armR: 0.3, armLz: 0.25, headY: 0.44, hipX: -0.032 }],
    [0.39, { lean: 0.17, armL: -0.8, twist: -0.22, headY: -0.15, armR: 0.31, roll: 0.08 }],
    [0.58, { twist: -0.06, headY: -0.29, armR: -0.46, elbowR: -1.43, armL: -0.59, hipX: 0.033 }],
    [0.81, { lean: 0.24, armL: -0.71, headX: -0.32, armR: -0.22, headY: 0.27, twist: -0.21, hipY: -0.063 }],
  ],
  attack: [
    [0.16, { lean: 0.27, armL: -1.73, armLy: -0.26, elbowL: -0.37, armR: 0.37, twist: -0.47, headY: 0.43 }],
    [
      0.35,
      { lean: 0.13, armL: -1.15, armR: -1.96, armRz: -1.04, elbowR: -0.63, twist: -0.65, hipX: -0.061, headY: 0.64 },
    ],
    [
      hit,
      {
        lean: 0.38,
        armR: -1.96,
        armRy: 0.18,
        armRz: -0.07,
        elbowR: -0.11,
        armL: 0.25,
        armLz: 0.42,
        twist: 0.17,
        headY: -0.19,
        headX: -0.34,
        hipY: -0.061,
      },
    ],
    [
      0.7,
      {
        lean: 0.43,
        twist: 0.71,
        roll: -0.23,
        armR: -1.39,
        armRy: 0.58,
        armRz: -0.08,
        elbowR: -0.67,
        armL: 0.45,
        headY: -0.55,
        hipY: -0.084,
      },
    ],
    [0.83, { lean: 0.25, twist: 0.11, armL: -0.31, armR: -0.46, elbowR: -1.32, headY: -0.07 }],
  ],
} as const satisfies Routine;
