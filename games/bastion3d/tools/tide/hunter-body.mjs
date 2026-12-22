// HB, the manta-winged stalker: long legs, a stiff pair of wing points at the shoulders, feather skirt and sash.
import { bind, skeleton } from './bind.mjs';
import { figureAct, figureBones, figureGrip, figureSkin, heads, placer, tipsOf } from './figure.mjs';

const TRUNK = {
  Hip: [0.025, 0.06, 0],
  Waist: [0.03, 0.125, 0],
  Spine01: [0.035, 0.185, 0],
  Spine02: [0.03, 0.24, 0],
  NeckTwist01: [0.025, 0.325, 0],
  Head: [0.04, 0.37, 0],
};
const SIDE = {
  Clavicle: [0.015, 0.3, 0.03],
  Upperarm: [0.005, 0.285, 0.098],
  Forearm: [0.0, 0.165, 0.153],
  Hand: [0.036, 0.055, 0.194],
  Index: [
    [0.054, -0.003, 0.207],
    [0.056, -0.016, 0.205],
    [0.057, -0.027, 0.201],
    [0.057, -0.042, 0.194],
  ],
  Mid: [
    [0.044, -0.005, 0.209],
    [0.044, -0.019, 0.207],
    [0.044, -0.031, 0.203],
    [0.043, -0.047, 0.195],
  ],
  Ring: [
    [0.032, -0.005, 0.21],
    [0.031, -0.018, 0.208],
    [0.031, -0.029, 0.204],
    [0.03, -0.043, 0.197],
  ],
  Pinky: [
    [0.021, -0.002, 0.21],
    [0.02, -0.012, 0.209],
    [0.019, -0.02, 0.206],
    [0.018, -0.031, 0.201],
  ],
  Thumb: [
    [0.054, 0.034, 0.188],
    [0.062, 0.02, 0.181],
    [0.067, 0.006, 0.178],
    [0.072, -0.009, 0.179],
  ],
  Thigh: [0.02, 0.025, 0.058],
  Calf: [0.018, -0.185, 0.103],
  Foot: [-0.022, -0.415, 0.143],
  ToeBase: [0.05, -0.47, 0.158],
};
const CLOTH = {
  Cape: ['Chest', [-0.06, 0.3, 0], [-0.085, 0.22, 0], [-0.1, 0.13, 0], [-0.103, 0.05, 0]],
  Tassel: ['Hips', [-0.05, 0.07, 0], [-0.075, -0.03, 0], [-0.1, -0.15, 0]],
  Apron: ['Hips', [0.075, 0.06, 0.0], [0.085, -0.05, 0.0], [0.075, -0.15, 0.0]],
  Sash: ['Hips', [0.09, 0.08, -0.085], [0.098, -0.02, -0.105], [0.09, -0.135, -0.13]],
};
const THICK = { hips: 0.07, waist: 0.05, spine: 0.055, chest: 0.065, neck: 0.03, head: 0.06, clav: 0.02, arm: 0.03 };
Object.assign(THICK, { fore: 0.03, hand: 0.018, finger: 0.0058, thigh: 0.05, calf: 0.045, foot: 0.03, toe: 0.028 });

/** Wing points are stiff boards from the shoulder out. */
function wings([x, y, z]) {
  const out = Math.abs(z);
  const s = z > 0 ? 'R' : 'L';
  if (y > 0.315 && out > 0.1 && y < 0.42) return `Wing${s}`;
  if (x < -0.035 && y > 0.1 && out > 0.07 + 0.5 * Math.max(0, 0.32 - y) * 0.2 && y > 0.32 - (out - 0.07) * 1.9 - 0.12)
    return `Wing${s}`;
  return undefined;
}
export const hunterBody = {
  id: 'HB',
  height: 2.2,
  tool: { id: 'W4', length: 2.35, grip: 0.44 },
  build(body) {
    const joints = heads(TRUNK, SIDE);
    const cloth = Object.entries(CLOTH).flatMap(([n, [by, ...p]]) =>
      p.slice(0, -1).map((at, i) => [`${n}${i + 1}`, i ? `${n}${i}` : by, at]),
    );
    const points = [
      ['WingR', 'Chest', [-0.02, 0.33, 0.07]],
      ['WingL', 'Chest', [-0.02, 0.33, -0.07]],
    ];
    skeleton(body, figureBones(body, joints, [...cloth, ...points]));
    const to = placer(body);
    const k = body.scale;
    const skin = figureSkin(body, THICK, tipsOf(TRUNK, SIDE, { crown: [0.03, 0.45, 0], toe: [0.11, -0.48, 0.17] }));
    for (const [n, [, ...p]] of Object.entries(CLOTH))
      for (let i = 0; i < p.length - 1; i++)
        skin[`${n}${i + 1}`] = [(n === 'Cape' ? 0.05 : 0.025) * k, to.vector(p[i + 1])];
    bind(body, skin, { rule: (p) => wings([p.x / k, p.y / k + body.low, p.z / k]), soft: 5 });
  },
  chains: (to) =>
    Object.entries(CLOTH).map(([n, [, ...p]]) => ({
      bones: p.slice(0, -1).map((_, i) => `${n}${i + 1}`),
      tip: to(p.at(-1)),
      stiff: n === 'Cape' ? 40 : 60,
      drag: 5.5,
      most: 42,
      limbs:
        n === 'Cape'
          ? [['Hips', 'Chest', 0.07 * to.scale]]
          : ['R', 'L'].map((s) => [`Thigh${s}`, `Calf${s}`, 0.05 * to.scale]),
    })),
  grip: figureGrip,
  act: figureAct,
};
