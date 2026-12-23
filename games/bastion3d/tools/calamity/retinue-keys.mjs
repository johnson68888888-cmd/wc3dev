// What the widow's retinue does; rows as in widow-keys.mjs, poses as in retinue-rig.mjs.
const KNEEL = {
  y: -0.21,
  bow: 14,
  lean: 4,
  nod: -26,
  feet: [0.13, 0, 0, -0.2, 0.05, 55],
  grip: [0.15, -0.02, 0.05],
  az: 0,
  el: -86,
  lap: -30,
  left: [0.12, -0.05, 0.08],
  point: [1, -0.3, -0.4],
};
const guard = {
  Idle: {
    seconds: 3.927,
    loop: true,
    rows: [
      [0, {}],
      [1.9, { look: 9, nod: -3, el: -46 }],
    ],
  },
  Walk: {
    seconds: 1,
    loop: true,
    stride: 0.62,
    rows: [
      [
        0,
        {
          lean: 7,
          twist: -9,
          y: -0.03,
          feet: [0.16, 0, -12, -0.15, 0, 26],
          tail: 16,
          az: 40,
          el: -40,
          grip: [0.02, -0.01, 0.21],
          left: [0.1, 0, 0.19],
        },
      ],
      [
        0.25,
        { lean: 7, y: -0.012, feet: [0.01, 0, 0, 0.0, 0.06, 20], tail: 18, az: 36, el: -42, grip: [0.05, -0.01, 0.21] },
        'line',
      ],
      [
        0.5,
        {
          lean: 7,
          twist: 9,
          y: -0.03,
          feet: [-0.15, 0, 26, 0.16, 0, -12],
          tail: 16,
          az: 30,
          el: -46,
          grip: [0.1, 0, 0.2],
          left: [-0.04, -0.01, 0.21],
        },
        'line',
      ],
      [
        0.75,
        { lean: 7, y: -0.012, feet: [0.0, 0.06, 20, 0.01, 0, 0], tail: 18, az: 36, el: -42, grip: [0.05, -0.01, 0.21] },
        'line',
      ],
    ],
  },
  Strike: {
    seconds: 1,
    hits: [0.36],
    rows: [
      [0, {}],
      [
        0.22,
        {
          x: -0.03,
          y: -0.05,
          twist: -34,
          bow: 4,
          grip: [-0.06, 0.16, 0.19],
          az: 4,
          el: 2,
          cut: 88,
          feet: [-0.12, 0, 10, 0.05, 0, 0],
          left: [0.2, 0.14, 0.12],
          point: [1, 0.2, 0],
          tail: -6,
        },
      ],
      [
        0.36,
        {
          x: 0.13,
          y: -0.11,
          twist: 34,
          bow: 12,
          lean: 8,
          grip: [0.33, 0.13, 0.05],
          az: 0,
          el: -4,
          cut: 88,
          feet: [0.13, 0, 0, -0.27, 0.03, 40],
          left: [-0.08, 0.04, 0.22],
          tail: 40,
        },
        'in',
      ],
      [
        0.52,
        {
          x: 0.13,
          y: -0.11,
          twist: 34,
          bow: 13,
          lean: 8,
          grip: [0.33, 0.13, 0.05],
          az: 0,
          el: -4,
          cut: 88,
          feet: [0.13, 0, 0, -0.27, 0.03, 40],
          left: [-0.08, 0.04, 0.22],
          tail: 14,
        },
        'out',
      ],
      [1, {}],
    ],
  },
  Kneel: {
    seconds: 3.927,
    loop: true,
    rows: [
      [0, KNEEL],
      [2, { ...KNEEL, nod: -29 }],
    ],
  },
  /** Up from the knee, and the blade across the breast. */
  Rise: {
    seconds: 1.3,
    rows: [
      [0, KNEEL],
      [0.45, { bow: -3, nod: 4, feet: [0.04, 0, 0, -0.04, 0, 0], grip: [0.13, 0.12, 0.04], az: 0, el: 88, lap: -4 }],
      [0.6, { bow: -4, nod: 5, grip: [0.14, 0.16, 0.03], az: 0, el: 90 }, 'out'],
      [0.85, { bow: -3, grip: [0.14, 0.16, 0.03], az: 0, el: 90 }],
      [1, { twist: -14, grip: [0.08, 0.02, 0.25], az: 62, el: -18, tail: 12 }, 'in'],
      [1.3, {}],
    ],
  },
  /** Out of the blood that was poured for him. */
  Emerge: {
    seconds: 1.1,
    rows: [
      [0, { ...KNEEL, y: -1.25, lap: 0 }],
      [0.6, { ...KNEEL, y: -0.15, bow: 20 }, 'out'],
      [1.1, {}],
    ],
  },
  Death: {
    seconds: 1.7,
    rows: [
      [0, {}],
      [
        0.16,
        { bow: -18, nod: 20, x: -0.06, grip: [0.0, 0.05, 0.28], az: 80, el: 10, feet: [-0.03, 0, 0, -0.1, 0, 0] },
        'out',
      ],
      [0.6, { ...KNEEL, bow: 30, nod: -34 }, 'in'],
      [1.7, { ...KNEEL, bow: 38, y: -0.23, nod: -40, sway: 0 }],
    ],
  },
};
const hands = (left, point, palm) => ({ left, point, palm });
const HANGS = hands([0.05, 0.02, 0.2], [0.3, -1, 0.1], [0, 0, -1]);
const both = (own) => ({ right: own, ...own });
const CUPPED = both(hands([0.15, 0.17, 0.07], [0.8, 0.4, -0.5], [0, 0.6, -1]));
const rested = both(HANGS);
const warlock = {
  Idle: {
    seconds: 3.927,
    loop: true,
    rows: [
      [0, rested],
      [2, { ...both(hands([0.08, 0.05, 0.18], [0.5, -1, 0], [0, 0, -1])), nod: -6 }],
    ],
  },
  Walk: {
    seconds: 1.1,
    loop: true,
    stride: 0.52,
    rows: [
      [0, { ...rested, lean: 6, y: -0.02, feet: [0.13, 0, -8, -0.12, 0, 20], tail: 20 }],
      [0.28, { ...rested, lean: 6, y: -0.008, feet: [0, 0, 0, 0, 0.04, 14], tail: 22 }, 'line'],
      [0.55, { ...rested, lean: 6, y: -0.02, feet: [-0.12, 0, 20, 0.13, 0, -8], tail: 20 }, 'line'],
      [0.82, { ...rested, lean: 6, y: -0.008, feet: [0, 0.04, 14, 0, 0, 0], tail: 22 }, 'line'],
    ],
  },
  /** Between his palms he gathers a drop and throws it. */
  Strike: {
    seconds: 1,
    hits: [0.45],
    rows: [
      [0, rested],
      [0.28, { ...CUPPED, bow: -6, nod: 6, twist: -10 }],
      [
        0.45,
        {
          ...both(hands([0.3, 0.17, 0.08], [1, 0.5, 0], [1, 0, 0])),
          bow: 14,
          lean: 6,
          nod: -10,
          tail: 24,
          feet: [0.12, 0, 0, -0.12, 0, 20],
          y: -0.03,
        },
        'in',
      ],
      [
        0.62,
        {
          ...both(hands([0.3, 0.16, 0.09], [1, 0.4, 0], [1, 0, 0])),
          bow: 15,
          lean: 6,
          nod: -10,
          feet: [0.12, 0, 0, -0.12, 0, 20],
          y: -0.03,
        },
        'out',
      ],
      [1, rested],
    ],
  },
  Ward: {
    seconds: 1.3,
    hits: [0.52],
    rows: [
      [0, rested],
      [0.32, { ...both(hands([0.12, 0.05, 0.1], [0.9, -0.3, 0], [0, 1, 0])), bow: 10, nod: -14 }],
      [0.52, { ...both(hands([0.1, 0.36, 0.2], [0.1, 1, 0.3], [1, 0, 0])), bow: -12, nod: 16, tail: 14 }, 'in'],
      [0.85, { ...both(hands([0.1, 0.35, 0.21], [0.1, 1, 0.35], [1, 0, 0])), bow: -10, nod: 14 }, 'out'],
      [1.3, rested],
    ],
  },
  Emerge: {
    seconds: 1.2,
    rows: [
      [0, { ...CUPPED, y: -1.25, feet: [0, -1.25, 0, 0, -1.25, 0] }],
      [0.75, { ...CUPPED, y: 0, nod: -20, bow: 8 }, 'out'],
      [1.2, rested],
    ],
  },
  Death: {
    seconds: 1.7,
    rows: [
      [0, rested],
      [0.18, { ...both(hands([0.02, 0.2, 0.28], [0, 0.4, 1], [1, 0, 0])), bow: -20, nod: 24, x: -0.05 }, 'out'],
      [0.8, { ...CUPPED, y: -0.24, bow: 30, nod: -34, feet: [-0.02, 0.03, 60, -0.12, 0.03, 60], lap: -24 }, 'in'],
      [1.7, { ...CUPPED, y: -0.25, bow: 40, nod: -40, feet: [-0.02, 0.03, 60, -0.12, 0.03, 60], lap: -26, sway: 0 }],
    ],
  },
};
export const RETINUE = { R21: guard, R22: warlock };
