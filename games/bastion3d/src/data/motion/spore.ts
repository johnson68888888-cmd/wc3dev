// 14. Short spasms interrupt the spore host's long inhalation. The chest leads the heave.
import { ZOMBIE } from '../zombies.ts';
import type { Routine } from './tracks.ts';

const hit = ZOMBIE.hitAt;
export const SPORE_ACT = {
  seconds: 4.65,
  rest: {
    lean: -0.08,
    headX: 0.12,
    armL: -0.24,
    armR: -0.48,
    armLz: 0.37,
    armRz: -0.46,
    elbowL: -0.46,
    elbowR: -0.39,
    kneeL: 0.14,
    kneeR: 0.21,
    hipY: -0.02,
  },
  idle: [
    [0.31, { lean: -0.24, headX: -0.11, armLz: 0.68, armRz: -0.67, armL: -0.61, armR: -0.78, hipY: 0.002 }],
    [0.4, { lean: 0.1, roll: 0.12, headX: 0.24, armL: -0.38, armR: -0.27, hipY: -0.031 }],
    [0.47, { lean: -0.09, headX: 0.01, armLz: 0.59, armRz: -0.54, hipY: -0.014 }],
    [0.55, { lean: 0.06, headX: 0.2, roll: -0.09, armR: -0.19, hipY: -0.027 }],
    [0.78, { lean: -0.17, headX: 0.04, twist: 0.18, armLz: 0.45, armRz: -0.56 }],
  ],
  attack: [
    [0.19, { lean: 0.21, armL: -0.9, armR: -0.95, elbowL: -1.08, elbowR: -0.98, headX: 0.16, hipY: -0.056 }],
    [0.4, { lean: -0.36, armLz: 0.94, armRz: -0.99, armL: -0.67, armR: -0.72, headX: -0.09 }],
    [
      hit,
      {
        lean: 0.49,
        headX: -0.38,
        armL: 0.47,
        armR: 0.54,
        armLz: 0.66,
        armRz: -0.72,
        legL: -0.36,
        kneeL: 0.4,
        hipY: -0.054,
      },
    ],
    [0.65, { lean: 0.55, headX: -0.14, armL: -0.14, armR: -0.23, hipY: -0.07, kneeL: 0.41 }],
    [0.81, { lean: 0.12, armL: -1.06, armR: -1.15, headX: 0.06, roll: 0.13 }],
  ],
} as const satisfies Routine;
