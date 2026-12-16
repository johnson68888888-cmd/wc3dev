// 13. Weight rolls across the belly. The elbows trail the lift, then the knees absorb a double drop.
import { ZOMBIE } from '../zombies.ts';
import type { Routine } from './tracks.ts';

const hit = ZOMBIE.hitAt;
export const BUTCHER_ACT = {
  seconds: 5.15,
  rest: {
    lean: 0.12,
    headX: -0.16,
    armL: -0.48,
    armR: -0.34,
    armLz: 0.25,
    armRz: -0.31,
    elbowL: -0.52,
    elbowR: -0.29,
    kneeL: 0.19,
    kneeR: 0.18,
    legL: -0.1,
    legR: -0.08,
    hipY: -0.02,
  },
  idle: [
    [0.24, { lean: -0.05, headX: -0.23, armL: -0.66, armR: -0.54, armLz: 0.37, armRz: -0.42, hipY: 0.002 }],
    [0.43, { lean: 0.16, headX: -0.1, armL: -0.57, hipX: 0.062, roll: 0.1, twist: 0.13, kneeR: 0.31 }],
    [0.57, { lean: 0.26, headX: 0.01, hipX: 0.05, hipY: -0.034, armR: -0.28, roll: 0.06 }],
    [0.78, { lean: 0.08, hipX: -0.062, roll: -0.09, twist: -0.16, headY: -0.28, armL: -0.35, armR: -0.69 }],
  ],
  attack: [
    [0.12, { lean: 0.36, kneeL: 0.39, kneeR: 0.37, hipY: -0.065, armL: -0.24, armR: -0.07 }],
    [0.34, { lean: -0.21, armL: -2.45, armR: -2.14, elbowL: -0.87, elbowR: -1.05, headX: 0.24 }],
    [0.43, { lean: -0.24, armL: -2.76, armR: -2.72, elbowL: -0.47, elbowR: -0.52, headX: 0.27, hipY: 0.01 }],
    [
      hit,
      {
        lean: 0.64,
        armL: -1.34,
        armR: -1.42,
        elbowL: -0.12,
        elbowR: -0.1,
        headX: -0.32,
        kneeL: 0.53,
        kneeR: 0.49,
        legL: -0.42,
        hipY: -0.097,
      },
    ],
    [0.62, { lean: 0.76, armL: -0.71, armR: -0.8, headX: -0.2, kneeL: 0.64, kneeR: 0.55, hipY: -0.126, legL: -0.42 }],
    [0.77, { lean: 0.55, armL: -0.91, armR: -0.88, headX: -0.39, hipY: -0.08, kneeL: 0.41, kneeR: 0.45 }],
  ],
} as const satisfies Routine;
