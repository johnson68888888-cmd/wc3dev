// 15. Shoulders settle under the beam, then brace. Keep the beam at the hand through the follow-through.
import { ZOMBIE } from '../zombies.ts';
import type { Routine } from './tracks.ts';

const hit = ZOMBIE.hitAt;
export const RAM_ACT = {
  seconds: 5.9,
  rest: {
    lean: 0.21,
    headX: -0.28,
    twist: -0.17,
    headY: 0.14,
    armR: -0.48,
    elbowR: -0.92,
    armL: -1.05,
    armLy: -0.45,
    elbowL: -0.82,
    wpnX: -0.35,
    kneeL: 0.22,
    kneeR: 0.19,
    legL: -0.21,
    hipY: -0.025,
  },
  idle: [
    [0.25, { lean: 0.26, headX: -0.21, armR: -0.43, elbowR: -0.95, hipX: -0.049, hipY: -0.04, roll: -0.07 }],
    [0.43, { lean: 0.14, armR: -0.57, elbowR: -0.96, armL: -1.15, headX: -0.16, hipX: -0.03, wpnX: -0.27 }],
    [0.66, { lean: 0.16, headX: -0.22, twist: -0.03, headY: 0.27, hipX: 0.032, roll: 0.05 }],
    [0.87, { lean: 0.2, headX: -0.25, headY: -0.13, twist: -0.11 }],
  ],
  attack: [
    [0.17, { lean: 0.24, hipY: -0.06, armR: -0.37, elbowR: -1.07, armL: -0.93, kneeL: 0.42 }],
    [
      0.4,
      {
        lean: -0.08,
        armR: 0.31,
        elbowR: -1.56,
        wpnX: -0.26,
        wpnRecoil: 0.035,
        armL: -0.7,
        twist: -0.52,
        headY: 0.42,
        headX: 0.11,
        hipX: -0.09,
      },
    ],
    [
      hit,
      {
        lean: 0.42,
        armR: -1.18,
        elbowR: -0.66,
        wpnX: -0.14,
        wpnRecoil: -0.025,
        armL: -1.46,
        elbowL: -0.55,
        twist: 0.26,
        headY: -0.2,
        headX: -0.39,
        legL: -0.45,
        kneeL: 0.52,
        hipY: -0.073,
      },
    ],
    [
      0.64,
      {
        lean: 0.36,
        armR: -1.05,
        elbowR: -0.74,
        armL: -1.39,
        twist: 0.17,
        headY: -0.08,
        headX: -0.32,
        kneeL: 0.43,
        legL: -0.36,
        hipY: -0.068,
        wpnX: -0.15,
      },
    ],
    [0.86, { lean: 0.28, twist: -0.07, armL: -1.19, armR: -0.69, hipY: -0.048 }],
  ],
} as const satisfies Routine;
