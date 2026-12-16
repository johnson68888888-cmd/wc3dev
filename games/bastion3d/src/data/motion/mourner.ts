// 11. An undertaker taking a slow bow. Both sleeves close around the target, left hand first.
import { ZOMBIE } from '../zombies.ts';
import type { Routine } from './tracks.ts';

const hit = ZOMBIE.hitAt;
export const MOURNER_ACT = {
  seconds: 7.1,
  rest: {
    lean: 0.055,
    twist: -0.12,
    headX: -0.1,
    headY: 0.17,
    armL: -0.55,
    armR: -0.14,
    armLy: -0.59,
    elbowL: -1.21,
    elbowR: -0.43,
    armRz: -0.16,
    kneeR: 0.13,
    legR: -0.08,
  },
  idle: [
    [0.23, { lean: 0.01, armL: -0.76, armLy: -0.67, elbowL: -1.32, headX: -0.17, hipX: 0.017 }],
    [0.48, { lean: 0.14, headX: 0.22, headY: -0.04, armL: -0.36, armR: -0.34, elbowR: -0.72, hipY: -0.012 }],
    [0.69, { lean: 0.1, twist: 0.18, headY: -0.46, armL: -0.22, elbowL: -0.54, armR: -0.38, hipX: -0.026 }],
    [0.85, { headY: -0.03, headX: -0.17, armL: -0.45, elbowL: -0.85 }],
  ],
  attack: [
    [0.18, { lean: -0.08, armL: -1.22, elbowL: -0.75, armR: -0.7, armRz: -0.33 }],
    [
      0.39,
      { lean: -0.14, armL: -1.64, armLy: -0.04, armLz: 0.87, armR: -1.28, armRz: -0.81, headX: 0.15, twist: 0.25 },
    ],
    [
      hit,
      {
        lean: 0.28,
        twist: -0.14,
        armL: -1.84,
        armLz: 0.04,
        armLy: -0.14,
        elbowL: -0.14,
        armR: -1.68,
        armRz: -0.21,
        elbowR: -0.33,
        headX: -0.22,
        kneeR: 0.31,
        legR: -0.24,
        hipY: -0.034,
      },
    ],
    [
      0.68,
      {
        lean: 0.34,
        armL: -1.12,
        armLy: -0.36,
        armR: -1.25,
        armRy: 0.34,
        elbowR: -1.03,
        headX: 0.02,
        twist: 0.15,
        hipY: -0.04,
      },
    ],
    [0.86, { lean: 0.18, armL: -0.79, armR: -0.58, headX: 0.16 }],
  ],
} as const satisfies Routine;
