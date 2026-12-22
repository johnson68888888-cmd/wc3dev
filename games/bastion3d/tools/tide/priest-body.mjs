// PB, the silent priest: a slim walker inside a bell of cloth. Hood and mantle ride the chest, everything below swings.
import { bind, skeleton } from './bind.mjs';
import { figureAct, figureBones, figureGrip, figureSkin, heads, placer, tipsOf } from './figure.mjs';

const TRUNK = {
  Hip: [0.01, 0.055, 0],
  Waist: [0.015, 0.115, 0],
  Spine01: [0.02, 0.17, 0],
  Spine02: [0.02, 0.23, 0],
  NeckTwist01: [0.02, 0.325, 0],
  Head: [0.028, 0.365, 0],
};
const SIDE = {
  Clavicle: [0.01, 0.295, 0.03],
  Upperarm: [0.0, 0.275, 0.095],
  Forearm: [-0.005, 0.15, 0.178],
  Hand: [0.045, 0.05, 0.243],
  Index: [
    [0.077, 0.006, 0.256],
    [0.081, -0.012, 0.256],
    [0.083, -0.026, 0.25],
    [0.082, -0.046, 0.243],
  ],
  Mid: [
    [0.066, 0.004, 0.26],
    [0.067, -0.013, 0.26],
    [0.068, -0.027, 0.255],
    [0.067, -0.045, 0.247],
  ],
  Ring: [
    [0.053, 0.004, 0.262],
    [0.053, -0.012, 0.262],
    [0.053, -0.025, 0.258],
    [0.052, -0.04, 0.25],
  ],
  Pinky: [
    [0.041, 0.007, 0.262],
    [0.04, -0.006, 0.263],
    [0.039, -0.017, 0.26],
    [0.039, -0.03, 0.254],
  ],
  Thumb: [
    [0.072, 0.034, 0.24],
    [0.083, 0.018, 0.234],
    [0.087, 0.003, 0.231],
    [0.09, -0.018, 0.231],
  ],
  Thigh: [0.005, 0.03, 0.055],
  Calf: [0.02, -0.2, 0.082],
  Foot: [-0.015, -0.425, 0.105],
  ToeBase: [0.055, -0.47, 0.118],
};
/** Chains of cloth on the right (or the middle): carrier, joints and tip. */
const CLOTH = {
  Panel: ['Hips', [0.098, 0.1, 0], [0.108, -0.06, 0], [0.114, -0.2, 0], [0.114, -0.33, 0]],
  Back: ['Hips', [-0.05, 0.07, 0], [-0.075, -0.04, 0], [-0.1, -0.13, 0], [-0.115, -0.2, 0]],
  Mantle: ['Chest', [-0.045, 0.28, 0], [-0.08, 0.215, 0], [-0.105, 0.12, 0]],
};
const PAIRS = {
  Band: ['Hips', [0.088, 0.1, 0.045], [0.094, -0.06, 0.095], [0.102, -0.22, 0.14], [0.112, -0.41, 0.185]],
  Tail: ['Hips', [-0.02, 0.05, 0.09], [-0.04, -0.09, 0.15], [-0.04, -0.23, 0.21], [-0.033, -0.4, 0.285]],
  Sleeve: ['Fore', [0.0, 0.12, 0.2], [0.012, 0.0, 0.205], [0.012, -0.13, 0.19]],
};
const THICK = { hips: 0.085, waist: 0.06, spine: 0.07, chest: 0.085, neck: 0.04, head: 0.075, clav: 0.03, arm: 0.035 };
Object.assign(THICK, { fore: 0.026, hand: 0.02, finger: 0.0065, thigh: 0.05, calf: 0.045, foot: 0.035, toe: 0.028 });
const flip = ([x, y, z]) => [x, y, -z];
const chains = () => [
  ...Object.entries(CLOTH).map(([n, c]) => [n, ...c]),
  ...Object.entries(PAIRS).flatMap(([n, [by, ...p]]) => [
    [`${n}R`, by === 'Fore' ? 'ForeR' : by, ...p],
    [`${n}L`, by === 'Fore' ? 'ForeL' : by, ...p.map(flip)],
  ]),
];
const legs = (k) =>
  ['R', 'L'].flatMap((s) => [
    [`Thigh${s}`, `Calf${s}`, 0.052 * k],
    [`Calf${s}`, `Foot${s}`, 0.045 * k],
  ]);

export const priestBody = {
  id: 'PB',
  height: 2.15,
  tool: { id: 'W3', length: 2.25, grip: 0.435 },
  build(body) {
    const joints = heads(TRUNK, SIDE);
    const rows = chains().flatMap(([n, by, ...p]) =>
      p.slice(0, -1).map((at, i) => [`${n}${i + 1}`, i ? `${n}${i}` : by, at]),
    );
    skeleton(body, figureBones(body, joints, rows));
    const to = placer(body);
    const skin = figureSkin(body, THICK, tipsOf(TRUNK, SIDE, { crown: [0.01, 0.45, 0], toe: [0.1, -0.48, 0.125] }));
    for (const [n, , ...p] of chains())
      for (let i = 0; i < p.length - 1; i++)
        skin[`${n}${i + 1}`] = [(n === 'Back' ? 0.05 : 0.022) * body.scale, to.vector(p[i + 1])];
    bind(body, skin, { soft: 6 });
  },
  chains: (to) =>
    chains().map(([n, , ...p]) => ({
      bones: p.slice(0, -1).map((_, i) => `${n}${i + 1}`),
      tip: to(p.at(-1)),
      stiff: n === 'Mantle' ? 90 : /Sleeve/.test(n) ? 22 : 34,
      drag: 5,
      most: 42,
      floor: 0.05,
      limbs: /Sleeve|Mantle/.test(n) ? [['Hips', 'Chest', 0.07 * to.scale]] : legs(to.scale),
    })),
  grip: figureGrip,
  act: figureAct,
};
