// QE, the empress of the abyss: a woman's body to the hips, then a tail in seven joints with three lobes of fin.
import { bind, skeleton } from './bind.mjs';
import { figureAct, figureBones, figureGrip, figureSkin, heads, placer, tipsOf } from './figure.mjs';

const MID = 0.122;
const TRUNK = {
  Hip: [0.035, 0.045, MID],
  Waist: [0.035, 0.1, MID],
  Spine01: [0.035, 0.15, MID],
  Spine02: [0.03, 0.2, MID],
  NeckTwist01: [0.02, 0.272, MID],
  Head: [0.028, 0.31, MID],
};
const SIDE = {
  Clavicle: [0.015, 0.243, 0.14],
  Upperarm: [0.005, 0.228, 0.182],
  Forearm: [0.003, 0.118, 0.226],
  Hand: [0.03, 0.042, 0.279],
  Index: [
    [0.044, 0.01, 0.296],
    [0.044, -0.005, 0.295],
    [0.044, -0.016, 0.291],
    [0.044, -0.03, 0.287],
  ],
  Mid: [
    [0.034, 0.01, 0.298],
    [0.034, -0.005, 0.297],
    [0.034, -0.017, 0.294],
    [0.033, -0.031, 0.289],
  ],
  Ring: [
    [0.024, 0.01, 0.299],
    [0.024, -0.004, 0.299],
    [0.023, -0.015, 0.297],
    [0.022, -0.028, 0.293],
  ],
  Pinky: [
    [0.014, 0.012, 0.299],
    [0.014, 0, 0.3],
    [0.013, -0.009, 0.299],
    [0.012, -0.018, 0.297],
  ],
  Thumb: [
    [0.043, 0.028, 0.279],
    [0.049, 0.015, 0.277],
    [0.052, 0.005, 0.277],
    [0.054, -0.008, 0.278],
  ],
};
/** Joints of the tail as it lies in the art, curled to her left. */
const TAIL = [
  [0.035, -0.02, 0.128],
  [0.036, -0.1, 0.148],
  [0.045, -0.18, 0.157],
  [0.055, -0.25, 0.135],
  [0.063, -0.31, 0.095],
  [0.068, -0.335, 0.045],
  [0.07, -0.333, -0.01],
];
const ROOT = [0.07, -0.328, -0.045];
/** Lobes of the tail fin: a fold and a tip each. */
const LOBES = {
  FinA: [
    [0.07, -0.21, -0.1],
    [0.07, -0.1, -0.19],
  ],
  FinB: [
    [0.07, -0.3, -0.17],
    [0.07, -0.29, -0.31],
  ],
  FinC: [
    [0.07, -0.41, -0.12],
    [0.07, -0.47, -0.23],
  ],
};
const GILL = [
  [-0.02, 0.255, 0.2],
  [-0.035, 0.27, 0.28],
  [-0.045, 0.28, 0.375],
];
const HAIR = [
  [-0.035, 0.33, MID],
  [-0.055, 0.245, MID],
  [-0.075, 0.17, MID],
  [-0.08, 0.1, MID],
];
const flip = ([x, y, z]) => [x, y, 2 * MID - z];
const THICK = {
  hips: 0.075,
  waist: 0.05,
  spine: 0.055,
  chest: 0.055,
  neck: 0.024,
  head: 0.045,
  clav: 0.012,
  arm: 0.024,
};
Object.assign(THICK, { fore: 0.025, hand: 0.017, finger: 0.0055 });

/** Her crown is one piece with the head, the fins at her shoulders are their own. */
function parts([x, y, z]) {
  const out = Math.abs(z - MID);
  const s = z > MID ? 'R' : 'L';
  if (y > 0.345 && out < 0.135 && x > 0.0) return 'Head';
  if (out > 0.075 && y > 0.15 && x < 0.0 && out + (y - 0.2) * 0.25 > 0.085)
    return out > 0.145 ? `Gill${s}2` : `Gill${s}1`;
  return undefined;
}
const rows = () => [
  ...TAIL.map((p, i) => [`Tail${i + 1}`, i ? `Tail${i}` : 'Hips', p]),
  ...Object.entries(LOBES).flatMap(([n, [fold]]) => [
    [`${n}1`, 'Tail7', ROOT],
    [`${n}2`, `${n}1`, fold],
  ]),
  ...['R', 'L'].flatMap((s) => {
    const m = s === 'R' ? (p) => p : flip;
    return [
      [`Gill${s}1`, 'Chest', m(GILL[0])],
      [`Gill${s}2`, `Gill${s}1`, m(GILL[1])],
    ];
  }),
  ...HAIR.slice(0, 3).map((p, i) => [`Hair${i + 1}`, i ? `Hair${i}` : 'Head', p]),
];
const THIN = [0.07, 0.066, 0.058, 0.05, 0.04, 0.032, 0.028];

/** How much of its way to straight each joint of the tail holds, and how it shares a backward sweep. */
const CURL = [0, 0, 6, 17, 21, 26, 24];
const SWEEP = [0.2, 0.2, 0.18, 0.15, 0.12, 0.09, 0.06];
/** `tail`: [sweep back in degrees, curl 0..1 (1: as delivered), beat in degrees, side beat]; `beat`: its clock in
 * turns.
 *  The wave starts at the hips and reaches the fan last. */
function swim(key) {
  const [back, curl, beat, side] = key.tail;
  const clock = key.beat[0] * Math.PI * 2;
  const out = {};
  CURL.forEach((c, i) => {
    const lag = clock - i * 0.62;
    const grows = 0.35 + i * 0.13;
    out[`Tail${i + 1}`] = [
      back * SWEEP[i] + beat * grows * Math.sin(lag),
      0,
      (curl - 1) * c + side * grows * Math.sin(lag - 0.9),
    ];
  });
  return out;
}

export const queenBody = {
  id: 'QE',
  height: 6.4,
  tool: { id: 'E7', length: 4.3, grip: 0.42 },
  build(body) {
    const joints = heads(TRUNK, SIDE, MID);
    skeleton(body, figureBones(body, joints, rows()));
    const to = placer(body);
    const k = body.scale;
    const skin = figureSkin(body, THICK, tipsOf(TRUNK, SIDE, { mid: MID, crown: [0.03, 0.4, MID] }));
    TAIL.forEach((_, i) => {
      skin[`Tail${i + 1}`] = [THIN[i] * k, to.vector(TAIL[i + 1] ?? ROOT)];
    });
    for (const [n, [fold, tip]] of Object.entries(LOBES)) {
      skin[`${n}1`] = [0.03 * k, to.vector(fold)];
      skin[`${n}2`] = [0.05 * k, to.vector(tip)];
    }
    for (const s of ['R', 'L']) {
      const m = s === 'R' ? (p) => p : flip;
      skin[`Gill${s}1`] = [0.03 * k, to.vector(m(GILL[1]))];
      skin[`Gill${s}2`] = [0.05 * k, to.vector(m(GILL[2]))];
    }
    for (let i = 0; i < 3; i++) skin[`Hair${i + 1}`] = [0.035 * k, to.vector(HAIR[i + 1])];
    bind(body, skin, { rule: (p) => parts([p.x / k, p.y / k + body.low, p.z / k]), soft: 7 });
  },
  chains: (to) => [
    {
      bones: ['Hair1', 'Hair2', 'Hair3'],
      tip: to(HAIR[3]),
      stiff: 26,
      drag: 5,
      sail: 1.1,
      weight: 0.35,
      most: 40,
      limbs: [['Hips', 'Chest', 0.06 * to.scale]],
    },
    ...Object.entries(LOBES).map(([n, [, tip]]) => ({
      bones: [`${n}1`, `${n}2`],
      tip: to(tip),
      stiff: 60,
      drag: 6,
      sail: 0.9,
      weight: 0.05,
      most: 48,
    })),
    ...['R', 'L'].map((s) => ({
      bones: [`Gill${s}1`, `Gill${s}2`],
      tip: to(s === 'R' ? GILL[2] : flip(GILL[2])),
      stiff: 130,
      drag: 7,
      sail: 0.7,
      weight: 0.1,
      most: 28,
    })),
  ],
  grip: figureGrip,
  act: (pose, key, grip) => figureAct(pose, { ...key, ...swim(key) }, grip),
};
