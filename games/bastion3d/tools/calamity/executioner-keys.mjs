// What the widow's executioner does with his scythe; rows as in widow-keys.mjs, poses as in retinue-rig.mjs.
import { steps } from './coffin-keys.mjs';
import { reaping, SHOULDERED, STANDS } from './scythe-keys.mjs';

const KNEEL = {
  ...STANDS,
  y: -0.2,
  bow: 12,
  lean: 4,
  nod: -26,
  feet: [0.13, 0, 0, -0.19, 0.05, 55],
  grip: [0.16, 0.02, 0.2],
  lap: -28,
  left: [0.13, -0.05, 0.1],
  point: [1, -0.3, -0.4],
};
export const executioner = {
  Idle: {
    seconds: 3.927,
    loop: true,
    rows: [
      [0, STANDS],
      [1.9, { ...STANDS, look: -8, nod: -3 }],
    ],
  },
  Walk: {
    seconds: 1.1,
    loop: true,
    stride: 0.6,
    rows: [
      [
        0,
        {
          ...SHOULDERED,
          lean: 6,
          twist: -7,
          y: -0.03,
          feet: [0.155, 0, -12, -0.145, 0, 26],
          tail: 14,
          left: [0.1, 0, 0.2],
        },
      ],
      [0.275, { ...SHOULDERED, lean: 6, y: -0.01, roll: 2, feet: [0.01, 0, 0, 0, 0.06, 20], tail: 16 }, 'line'],
      [
        0.55,
        {
          ...SHOULDERED,
          lean: 6,
          twist: 7,
          y: -0.03,
          feet: [-0.145, 0, 26, 0.155, 0, -12],
          tail: 14,
          left: [-0.05, -0.01, 0.22],
        },
        'line',
      ],
      [0.825, { ...SHOULDERED, lean: 6, y: -0.01, roll: -2, feet: [0, 0.06, 20, 0.01, 0, 0], tail: 16 }, 'line'],
    ],
  },
  ...reaping,
  Kneel: {
    seconds: 3.927,
    loop: true,
    rows: [
      [0, KNEEL],
      [2, { ...KNEEL, nod: -29 }],
    ],
  },
  Rise: {
    seconds: 1.3,
    rows: [
      [0, KNEEL],
      [0.5, { ...STANDS, bow: -4, nod: 5, grip: [0.13, 0.14, 0.2] }],
      [0.72, { ...STANDS, bow: -4, nod: 5, grip: [0.13, 0.16, 0.2] }, 'out'],
      [0.86, { ...STANDS, bow: 6, y: -0.02, grip: [0.12, -0.02, 0.22] }, 'in'],
      [1.3, STANDS],
    ],
  },
  Emerge: {
    seconds: 1.25,
    rows: steps(
      {
        bow: -2,
        nod: -22,
        grip: [0.12, 0.1, 0.1],
        az: 0,
        el: 88,
        left: [0.13, 0.12, 0.06],
        point: [0.2, 0.6, -1],
        sway: 0.2,
      },
      STANDS,
    ).map(([t, p, how]) => [t, t >= 1.25 ? STANDS : p, how]),
  },
  Death: {
    seconds: 1.8,
    rows: [
      [0, STANDS],
      [
        0.18,
        { bow: -16, nod: 18, x: -0.06, grip: [0.0, 0.08, 0.28], az: 70, el: 40, feet: [-0.03, 0, 0, -0.1, 0, 0] },
        'out',
      ],
      [0.7, { ...KNEEL, bow: 24, nod: -34 }, 'in'],
      [1.8, { ...KNEEL, bow: 32, y: -0.22, nod: -40, sway: 0 }],
    ],
  },
};
