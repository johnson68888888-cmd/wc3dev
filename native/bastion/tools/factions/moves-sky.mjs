// The machines of the sky court: a knight that pounds with his mace, and a marksman who shoulders his long gun.
// Lengths are shares of the height, angles radians. The blow lands and the shot leaves at 0.55 of the attack.
import { back, face, plus } from './falls.mjs';

const sentry = {
  arm: 'sky-mace',
  // The palm lies a little inside the wrist, half way to the fingers.
  palm: [0.012, -0.075, 0.012],
  stance: {
    hips: [0, -0.02, 0],
    held: [-0.25, 0.49, 0.13],
    aim: [0.5, 0, 0.12],
    handL: [0.25, 0.475, 0.06],
    curlR: [0.95],
    curlL: [0.55],
    poleR: [-0.35, -0.3, -1],
    footL: [0.035, 0, -0.025, 0, 0.1],
    footR: [-0.035, 0, -0.025, 0, 0.18],
  },
  calm: { breath: 0.7, sway: 1.1, glance: 0.9, arms: 0.8 },
  seconds: { Idle: 4.4, Walk: 1.16, Attack: 1.5, Hurt: 0.5, Death: 1.5 },
  gait: {
    step: 0.72,
    sink: 0.03,
    lift: 0.065,
    plant: 0.62,
    bounce: 0.016,
    roll: 0.024,
    hips: 0.09,
    chest: 0.13,
    arms: 0.075,
    tilt: 0.05,
    stoop: 0.06,
    push: 0.4,
    heel: 0.22,
  },
  Attack: [
    [0, {}],
    [0.12, { held: [-0.27, 0.6, 0.07], aim: [0.1, 0, 0.2], chest: [0, -0.18, 0] }],
    [
      0.34,
      {
        hips: [-0.012, -0.012, -0.03],
        lean: [-0.03, -0.16, 0],
        waist: [-0.06, -0.14, 0],
        chest: [-0.12, -0.34, 0.04],
        head: [0.05, 0.42, 0],
        held: [-0.24, 0.9, -0.05],
        aim: [-0.85, 0, 0.25],
        handL: [0.22, 0.6, 0.19],
        poleR: [-1, -0.2, -0.3],
        footL: [0.045, 0, -0.025, 0, 0.1],
      },
    ],
    [0.42, { held: [-0.24, 0.93, -0.03], aim: [-0.9, 0, 0.22], chest: [-0.12, -0.3, 0.04] }],
    [
      0.55,
      {
        hips: [0.015, -0.055, 0.055],
        lean: [0.08, 0.1, 0],
        waist: [0.16, 0.12, 0],
        chest: [0.2, 0.26, 0],
        head: [-0.24, -0.34, 0],
        held: [-0.12, 0.66, 0.24],
        aim: [1.08, 0.1, 0],
        handL: [0.26, 0.55, -0.08],
        poleR: [-0.8, -0.4, -0.5],
        footL: [0.12, 0, -0.025, 0, 0.1],
        footR: [-0.05, 0, -0.025, 0.3, 0.18],
      },
    ],
    [
      0.66,
      {
        hips: [0.018, -0.065, 0.06],
        waist: [0.2, 0.14, 0],
        chest: [0.24, 0.3, 0],
        head: [-0.28, -0.36, 0],
        held: [-0.08, 0.53, 0.22],
        aim: [1.6, 0.1, 0],
        footL: [0.12, 0, -0.025, 0, 0.1],
      },
    ],
    [
      0.86,
      {
        held: [-0.24, 0.5, 0.13],
        aim: [0.8, 0, 0.12],
        footL: [0.05, 0.012, -0.025, 0, 0.1],
        footR: [-0.035, 0, -0.025, 0, 0.18],
      },
    ],
  ],
  Hurt: [
    [0, {}],
    [
      0.3,
      {
        hips: [0, -0.025, -0.03],
        waist: [-0.08, 0.12, 0],
        chest: [-0.18, 0.2, 0],
        head: [-0.12, -0.1, 0.05],
        held: [-0.3, 0.54, 0.05],
        handL: [0.28, 0.54, 0.12],
      },
    ],
  ],
  Death: plus(face(0.48, 0.13), [
    [0, { flat: [0.075, 0.05] }],
    [0.4, { held: [-0.24, 0.44, 0.12], aim: [1.3, 0, 0.2], handL: [0.22, 0.44, 0.12] }],
    [0.8, { held: [-0.27, 0.86, 0.04], aim: [0.2, 0, 0.6], handL: [0.28, 0.72, 0.09], curlL: [0.3] }],
    [0.93, { held: [-0.28, 0.87, 0.09], aim: [0, 0, 0.7], handL: [0.3, 0.72, 0.12] }],
  ]),
};

const low = { held: [-0.1, 0.615, 0.12], aim: [0.42, 0.62, 0] };
const marksman = {
  arm: 'sky-gun',
  palm: [0.008, -0.052, 0.01],
  // The left hand lies under the white wood behind the barrel, fingers up on the far side.
  kit: { share: [0, 0.055, 0.38], under: [0.15, 0.3, -1.15], hollow: [-0.02, 0, 0] },
  stance: {
    hips: [0, -0.012, 0],
    lean: [0, -0.18, 0],
    chest: [0.02, -0.12, 0],
    head: [0.03, 0.26, 0],
    ...low,
    curlR: [0.8],
    curlL: [0.7],
    poleR: [-0.7, -0.8, -0.5],
    poleL: [0.6, -1, -0.1],
    footL: [0.05, 0, -0.045, 0, 0.05],
    footR: [-0.045, 0, -0.04, 0, 0.3],
  },
  calm: { breath: 1, sway: 0.9, glance: 1.2, arms: 0.7 },
  seconds: { Idle: 5, Walk: 0.98, Attack: 1.6, Hurt: 0.45, Death: 1.4 },
  gait: {
    step: 0.84,
    sink: 0.028,
    lift: 0.07,
    plant: 0.6,
    bounce: 0.012,
    roll: 0.013,
    hips: 0.12,
    chest: 0.09,
    arms: 0.05,
    tilt: 0.03,
    stoop: 0.07,
    carry: [0.3, 0.4, 0.15],
  },
  Attack: [
    [0, {}],
    [
      0.3,
      {
        hips: [0.01, -0.03, 0.005],
        lean: [0, -0.5, 0],
        waist: [0.02, -0.1, 0],
        chest: [0.03, -0.12, 0.03],
        head: [0.06, 0.62, -0.1],
        held: [-0.068, 0.752, 0.105],
        aim: [0, 0.72, 0],
        poleR: [-1, -0.35, -0.3],
        footL: [0.1, 0, -0.045, 0, 0.05],
        footR: [-0.07, 0, -0.04, 0, 0.45],
      },
    ],
    [
      0.53,
      {
        hips: [0.01, -0.032, 0.007],
        held: [-0.068, 0.753, 0.105],
        aim: [0, 0.72, 0],
        chest: [0.03, -0.12, 0.03],
        head: [0.06, 0.62, -0.1],
      },
    ],
    [
      0.6,
      {
        hips: [0.005, -0.028, -0.014],
        held: [-0.07, 0.768, 0.075],
        aim: [-0.17, 0.72, 0],
        chest: [-0.06, -0.17, 0.03],
        head: [0.02, 0.62, -0.06],
      },
    ],
    [
      0.74,
      {
        hips: [0.01, -0.03, 0.003],
        held: [-0.068, 0.752, 0.103],
        aim: [0.01, 0.72, 0],
        chest: [0.02, -0.12, 0.03],
        head: [0.06, 0.62, -0.1],
        footL: [0.1, 0, -0.045, 0, 0.05],
      },
    ],
  ],
  Hurt: [
    [0, {}],
    [
      0.3,
      {
        hips: [0, -0.02, -0.035],
        waist: [-0.1, 0.1, 0],
        chest: [-0.18, 0.05, 0.05],
        head: [-0.05, 0.1, 0.08],
        held: [-0.1, 0.64, 0.1],
        aim: [0.2, 0.7, 0.1],
      },
    ],
  ],
  Death: plus(back(0.56, 0.085), [
    [0.34, { held: [-0.14, 0.66, 0.14], aim: [-0.2, 0.7, 0.3], handL: [0.26, 0.7, 0.14], holds: [1] }],
    [0.5, { holds: [0] }],
    [0.66, { held: [-0.25, 0.6, 0.1], aim: [1.3, 0, 0.25], handL: [0.33, 0.72, 0.03], curlL: [0.4] }],
    [0.94, { held: [-0.28, 0.57, 0.05], aim: [1.55, 0, 0.3], handL: [0.36, 0.7, -0.03] }],
  ]),
};
marksman.stance.holds = [1];

export const SKY = { 'sky-sentry': sentry, 'sky-marksman': marksman };
