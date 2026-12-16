// 12. A blind listener twitches toward a sound, curls up, then springs with the left claw.
import { ZOMBIE } from '../zombies.ts';
import type { Routine } from './tracks.ts';

const hit = ZOMBIE.hitAt;
export const SPRINTER_ACT = {
  seconds: 3.8,
  rest: {
    lean: 0.52,
    headX: -0.47,
    armL: -0.96,
    armR: 0.26,
    elbowL: -0.67,
    elbowR: -0.89,
    armLz: 0.21,
    armRz: -0.26,
    legL: -0.43,
    legR: -0.12,
    kneeL: 0.57,
    kneeR: 0.38,
    hipY: -0.067,
  },
  idle: [
    [0.19, { lean: 0.59, headX: -0.39, armL: -1.05, armR: 0.34, hipY: -0.085 }],
    [0.26, { lean: 0.44, headY: 0.48, headX: -0.57, armL: -1.23, armR: 0.13, twist: 0.12 }],
    [0.43, { headY: 0.36, headX: -0.52, armR: 0.02, roll: 0.11 }],
    [0.51, { headY: -0.42, twist: -0.16, armR: -0.29, armL: -0.81, roll: -0.08 }],
    [0.76, { lean: 0.62, headY: -0.26, armR: -0.48, armL: -0.74, elbowL: -1.04, hipY: -0.094 }],
  ],
  attack: [
    [0.19, { lean: 0.39, twist: 0.41, armL: -0.35, armR: -1.44, elbowR: -0.41, headY: -0.29 }],
    [
      0.36,
      {
        lean: 0.68,
        twist: 0.53,
        armL: -0.05,
        armLz: 0.69,
        armR: -1.14,
        hipY: -0.124,
        kneeL: 0.76,
        kneeR: 0.59,
        headY: -0.4,
        headX: -0.69,
      },
    ],
    [
      hit,
      {
        lean: 0.64,
        twist: -0.27,
        armL: -2.21,
        armLy: -0.14,
        elbowL: -0.07,
        armR: 0.46,
        legL: -0.63,
        hipY: -0.035,
        headY: 0.18,
        headX: -0.55,
      },
    ],
    [
      0.65,
      {
        lean: 0.76,
        twist: -0.61,
        roll: -0.22,
        armL: -1.28,
        armLy: -0.67,
        armR: 0.21,
        headY: 0.36,
        headX: -0.49,
        hipY: -0.1,
      },
    ],
    [0.81, { lean: 0.62, armL: -0.34, elbowL: -1, armR: -0.52, twist: -0.16 }],
  ],
} as const satisfies Routine;
