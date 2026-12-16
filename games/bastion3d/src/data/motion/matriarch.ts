// 18. The matriarch probes with alternating wrists, opens wide and hooks inward from both sides.
import { ZOMBIE } from '../zombies.ts';
import type { Routine } from './tracks.ts';

const hit = ZOMBIE.hitAt;
export const MATRIARCH_ACT = {
  seconds: 5.2,
  rest: {
    lean: 0.08,
    headX: -0.13,
    roll: -0.04,
    armL: -1.13,
    armR: -0.84,
    armLz: 0.47,
    armRz: -0.54,
    elbowL: -0.96,
    elbowR: -1.16,
    legL: -0.13,
    kneeL: 0.17,
    kneeR: 0.15,
    hipY: -0.016,
  },
  idle: [
    [0.19, { lean: 0.13, armL: -1.47, elbowL: -0.48, armR: -0.71, headY: 0.34, hipX: 0.04, roll: 0.08 }],
    [0.36, { lean: 0.05, headY: 0.22, elbowL: -1.27, armLz: 0.58, armR: -1.11, hipX: 0.026 }],
    [0.54, { lean: 0.1, armR: -1.56, elbowR: -0.54, armL: -0.73, headY: -0.43, roll: -0.12, hipX: -0.043 }],
    [0.78, { lean: -0.04, headY: -0.14, armR: -1.21, armL: -1.28, armLz: 0.65, armRz: -0.63, headX: 0.18 }],
  ],
  attack: [
    [
      0.22,
      {
        lean: 0.26,
        armR: -0.64,
        armL: -0.48,
        elbowR: -1.61,
        elbowL: -1.55,
        headX: -0.3,
        kneeL: 0.36,
        kneeR: 0.34,
        hipY: -0.06,
      },
    ],
    [0.4, { lean: -0.08, armL: -1.6, armR: -1.76, armLz: 1.07, armRz: -1, elbowL: -0.82, elbowR: -0.64, headX: 0.13 }],
    [
      hit,
      {
        lean: 0.39,
        armL: -1.85,
        armR: -1.91,
        armLz: 0.09,
        armRz: -0.05,
        armLy: -0.27,
        armRy: 0.23,
        elbowL: -0.27,
        elbowR: -0.24,
        headX: -0.33,
        hipY: -0.055,
        kneeL: 0.34,
        kneeR: 0.35,
      },
    ],
    [
      0.69,
      {
        lean: 0.33,
        armL: -1.31,
        armR: -1.24,
        armLz: 0.12,
        armRz: -0.13,
        armLy: -0.52,
        armRy: 0.49,
        elbowL: -0.88,
        elbowR: -0.77,
        twist: 0.14,
        headX: -0.14,
      },
    ],
    [0.84, { lean: 0.14, armL: -1.19, armLz: 0.23, armRz: -0.25, elbowR: -1.45, headY: -0.24 }],
  ],
} as const satisfies Routine;
