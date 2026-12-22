// H04, the overseer of the dead: 2.8 m of plate that never hurries. A long executioner's axe in the right hand, the
// horde's banner on the back, a half cape over the left arm.
import { tread } from './biped.mjs';
import { plus, TAU, table, wave } from './keys.mjs';
import { wardenRest as REST } from './stances.mjs';
import { HIT, strike, wardenFall } from './warden-blow.mjs';
import { wardenBody } from './warden-body.mjs';

const idleLoop = 5.6;
const idle = table(
  REST,
  [
    [0, {}],
    [1.3, { head: [4, -4, 0], chest: [-3, 2, 0], hip: [0, -0.05, 0.015], hips: [0, 4, 0] }],
    [2.2, { head: [3, 24, 0], neck: [2, 8, 0], chest: [-3, 8, 0], hip: [0, -0.055, -0.03], hips: [0, 5, -1.5] }],
    [3.3, { head: [3, 26, 0], neck: [2, 8, 0], chest: [-3, 8, 0], hip: [0, -0.055, -0.03], hips: [0, 5, -1.5] }],
    [4.1, { head: [3, -26, 0], neck: [2, -8, 0], chest: [-3, -3, 0], hip: [0, -0.05, 0.02], hips: [0, 3, 0.5] }],
    [4.9, { head: [3, -24, 0], neck: [2, -8, 0], chest: [-3, -3, 0] }],
  ],
  idleLoop,
);
const breathe = (key, t) =>
  plus(key, {
    chest: [-1.3 * wave(t, 2.8), 0, 0],
    clavR: [1.4 * wave(t, 2.8, -0.06), 0],
    clavL: [1.4 * wave(t, 2.8, -0.06), 0],
    handR: [0, 0.008 * wave(t, 2.8), 0],
  });

const WALK = { stride: 1.78, duty: 0.66, lift: 0.13, land: 12, push: 26 };
const walkLoop = 1.4833;
function walk(u) {
  const R = tread(u, WALK);
  const L = tread(u + 0.5, WALK);
  const s = Math.sin(u * TAU);
  const c = Math.cos(u * TAU);
  // the weight drops hard onto each foot, then climbs slowly
  const v = (u * 2) % 1;
  const drop = -0.05 * Math.exp(-(((v - 0.14) / 0.11) ** 2)) + 0.018 * Math.sin((v - 0.3) * TAU);
  const jolt = Math.exp(-(((v - 0.17) / 0.1) ** 2));
  return {
    ...REST,
    hip: [0.02 * Math.sin(u * TAU * 2), -0.075 + drop, 0.062 * Math.sin(u * TAU - 0.2)],
    hips: [2 + 1.5 * jolt, 7 * c, -3.5 * s],
    waist: [1, -4 * c, 2.5 * s],
    chest: [1 + 3 * jolt, -7 * Math.cos(u * TAU - 0.3), 2.2 * s],
    neck: [1, 2 * c, 0],
    head: [3 + 2.5 * jolt, 3 * c, -1.5 * s],
    clavR: [-2.5 * jolt, 2],
    clavL: [-2.5 * jolt, 2],
    handR: [0.44 - 0.05 * c, -0.6 - 0.03 * jolt, 0.4],
    haft: [0.24 + 0.06 * c, 0.95, 0.27 + 0.04 * s],
    handL: [0.1 + 0.3 * Math.cos(u * TAU - 0.25), -0.8 + 0.06 * Math.max(0, c), 0.24],
    footR: [R[0], R[1], 0, R[2], 7],
    footL: [L[0], L[1], 0, L[2], 5],
  };
}

/** The order: butt of the axe on the ground, then blade up and thrown towards the enemy. */
const order = table(REST, [
  [0, REST],
  [
    0.32,
    {
      hip: [-0.05, -0.1, 0.03],
      hips: [2, -10, 0],
      chest: [4, -12, 2],
      head: [10, 6, 0],
      handR: [0.4, -0.5, 0.36],
      haft: [0.05, 0.98, 0.2],
      handL: [0.2, -0.75, 0.22],
      clavR: [2, -4],
    },
  ],
  [
    0.62,
    {
      hip: [0, 0.0, 0.02],
      hips: [-4, -6, 0],
      waist: [-4, 0, 0],
      chest: [-14, -8, 2],
      neck: [-4, 4, 0],
      head: [-10, 8, 0],
      handR: [0.62, 0.2, 0.34],
      haft: [0.3, 0.94, 0.12],
      clavR: [22, 0],
      handL: [-0.12, -0.7, 0.45],
      poleR: [-0.4, -0.5, 0.8],
    },
  ],
  [
    0.98,
    {
      hip: [-0.02, 0.0, 0.02],
      hips: [-5, -8, 0],
      waist: [-4, 0, 0],
      chest: [-16, -10, 2],
      neck: [-5, 4, 0],
      head: [-13, 8, 0],
      handR: [0.62, 0.25, 0.34],
      haft: [0.24, 0.95, 0.12],
      clavR: [24, 0],
      handL: [-0.14, -0.7, 0.47],
      poleR: [-0.4, -0.5, 0.8],
    },
  ],
  [
    1.12,
    {
      hip: [0.15, -0.16, -0.02],
      hips: [8, 14, 0],
      waist: [6, 6, 0],
      chest: [8, 14, -2],
      neck: [0, -6, 0],
      head: [-6, -14, 0],
      handR: [0.88, -0.02, 0.1],
      haft: [0.75, 0.66, 0.02],
      clavR: [6, 18],
      handL: [-0.2, -0.68, 0.42],
      footL: [0.36, 0, 0.03, 0, 2],
      footR: [-0.1, 0, 0.03, -14, 8],
    },
  ],
  [
    1.95,
    {
      hip: [0.16, -0.17, -0.02],
      hips: [8, 15, 0],
      waist: [6, 6, 0],
      chest: [9, 15, -2],
      neck: [0, -6, 0],
      head: [-7, -14, 0],
      handR: [0.88, -0.04, 0.1],
      haft: [0.77, 0.64, 0.02],
      clavR: [6, 18],
      handL: [-0.2, -0.68, 0.42],
      footL: [0.36, 0, 0.03, 0, 2],
      footR: [-0.1, 0, 0.03, -14, 8],
    },
  ],
  [
    2.3,
    {
      hip: [0.05, -0.09, 0],
      footL: [0.24, 0.07, 0.03, 4, 2],
      footR: [-0.1, 0, 0.03, 0, 8],
      hips: [3, 8, 0],
      waist: [1, 2, 0],
      chest: [2, 6, 0],
      handR: [0.6, -0.4, 0.24],
      haft: [0.4, 0.9, 0.1],
      clavR: [1, 6],
      handL: [0.02, -0.78, 0.3],
    },
  ],
  [2.6, REST],
]);
/** Called back to a burning wall: the axe sweeps over the shoulder and points home. */
const recall = table(REST, [
  [0, REST],
  [
    0.3,
    {
      hip: [0, -0.12, 0.02],
      hips: [6, 10, 0],
      chest: [10, 12, 0],
      head: [6, -6, 0],
      handR: [0.52, -0.55, 0.2],
      haft: [0.5, 0.8, 0.2],
      handL: [0.1, -0.78, 0.3],
    },
  ],
  [
    0.58,
    {
      hip: [-0.05, -0.04, 0.05],
      hips: [-3, -24, 2],
      waist: [-3, -14, 2],
      chest: [-8, -26, 3],
      neck: [0, -16, 0],
      head: [0, -38, 0],
      clavR: [14, -14],
      handR: [0.1, 0.36, 0.62],
      haft: [-0.12, 0.96, 0.4],
      handL: [0.4, -0.55, 0.1],
      footR: [-0.2, 0.0, 0.08, 0, 28],
    },
  ],
  [
    1.35,
    {
      hip: [-0.055, -0.045, 0.05],
      hips: [-3, -25, 2],
      waist: [-3, -14, 2],
      chest: [-8, -27, 3],
      neck: [0, -16, 0],
      head: [0, -40, 0],
      clavR: [14, -14],
      handR: [0.1, 0.37, 0.62],
      haft: [-0.15, 0.95, 0.42],
      handL: [0.4, -0.55, 0.1],
      footR: [-0.2, 0.0, 0.08, 0, 28],
    },
  ],
  [1.9, REST],
]);

export const warden = {
  ...wardenBody,
  clips: [
    { name: 'Idle', seconds: idleLoop, loop: true, key: (t) => breathe(idle(t), t) },
    { name: 'Walk', seconds: walkLoop, loop: true, stride: WALK.stride, key: (t) => walk(t / walkLoop) },
    { name: 'Order', seconds: 2.6, loop: false, hits: [1.12], key: order },
    { name: 'Recall', seconds: 1.9, loop: false, key: recall },
    { name: 'Attack', seconds: 2, loop: true, hits: [HIT], key: strike },
    { name: 'Death', seconds: 2.5, loop: false, floor: true, key: wardenFall },
  ],
};
