// C02: captured standing, walking and dying, scythe limbs astir; the stabs and the silk are written here.
import { plus, TAU, table } from '../duty/keys.mjs';
import { broodmotherBody, LIMB_REST } from './broodmother-body.mjs';

const REST = {
  ...LIMB_REST,
  hip: [0, -0.08, 0],
  hips: [6, 0, 0],
  waist: [4, 0, 0],
  chest: [6, 0, 0],
  neck: [-2, 0, 0],
  head: [-6, 0, 0],
  handR: [0.16, -0.42, 0.2],
  handL: [0.16, -0.42, 0.2],
  curlR: [0.3],
  curlL: [0.3],
  wristL: [0, 0, 0],
  footR: [-0.1, 0, 0, 0, 4],
  footL: [0.1, 0, 0, 0, 0],
};
const COILED = {
  hip: [-0.12, -0.2, 0],
  hips: [12, 0, 0],
  waist: [8, 0, 0],
  chest: [-2, 0, 0],
  neck: [-8, 0, 0],
  head: [-14, 0, 0],
  handR: [-0.1, -0.3, 0.42],
  handL: [-0.1, -0.3, 0.42],
  rootR: [-14, -8, 0],
  rootL: [-14, -8, 0],
  reachR: [-0.3, 0.52, 0.34],
  reachL: [-0.3, 0.52, 0.34],
  bladeR: [0.74, 0.3, -0.1],
  bladeL: [0.74, 0.3, -0.1],
  footL: [0.18, 0.04, 0, 6, 0],
  footR: [-0.2, 0, 0, 0, 10],
};
const LUNGE = {
  hip: [0.24, -0.28, 0],
  hips: [18, 0, 0],
  waist: [12, 0, 0],
  chest: [16, 0, 0],
  neck: [-12, 0, 0],
  head: [-22, 0, 0],
  handR: [-0.24, -0.34, 0.36],
  handL: [-0.24, -0.34, 0.36],
  footL: [0.5, 0, 0, 0, 0],
  footR: [-0.24, 0, 0, -24, 10],
};
const stab = (s, m) => ({
  hips: [18, 9 * m, 0],
  chest: [16, 13 * m, 0],
  [`root${s}`]: [26, 20, 0],
  [`reach${s}`]: [0.92, -0.05, 0.04],
  [`blade${s}`]: [0.98, -0.22, -0.04],
});
const back = (s) => ({ [`root${s}`]: [-6, 0, 0], [`reach${s}`]: [-0.1, 0.62, 0.36], [`blade${s}`]: [0.8, 0.2, -0.1] });
/** Coil, then right and left in one lunge: 47 % and 56 % of the clip. */
const stabs = table(REST, [
  [0, REST],
  [0.36, { ...COILED, hip: [-0.06, -0.14, 0] }],
  [0.66, COILED],
  [0.76, { ...COILED, hip: [-0.15, -0.22, 0], rootR: [-20, -10, 0] }],
  // over the shoulder, not through it
  [0.8, { rootR: [6, 10, 0], reachR: [0.45, 0.6, 0.2], bladeR: [0.9, 0.15, -0.12] }],
  [0.846, { ...LUNGE, ...stab('R', 1), ...back('L') }],
  [0.9, { ...LUNGE, ...stab('R', 1), ...back('L') }],
  [
    0.95,
    {
      rootL: [6, 10, 0],
      reachL: [0.45, 0.6, 0.2],
      bladeL: [0.9, 0.15, -0.12],
      rootR: [6, 10, 0],
      reachR: [0.5, 0.6, 0.2],
    },
  ],
  [1.008, { ...LUNGE, hip: [0.28, -0.3, 0], ...stab('L', -1), ...back('R') }],
  [1.1, { ...LUNGE, hip: [0.28, -0.3, 0], ...stab('L', -1), ...back('R') }],
  [
    1.44,
    {
      hip: [0.08, -0.14, 0],
      hips: [8, 0, 0],
      chest: [8, 0, 0],
      rootR: [0, 0, 0],
      rootL: [0, 0, 0],
      reachR: [-0.3, 0.1, 0.4],
      reachL: [-0.3, 0.2, 0.4],
      bladeR: [0.4, -0.5, -0.1],
      bladeL: [0.5, -0.4, -0.1],
      footL: [0.3, 0.06, 0, 4, 0],
      footR: [-0.18, 0, 0, 0, 8],
    },
  ],
  [1.8, REST],
]);

const SPREAD = {
  hip: [-0.1, -0.04, 0],
  hips: [-4, 0, 0],
  waist: [-6, 0, 0],
  chest: [-16, 0, 0],
  neck: [-8, 0, 0],
  head: [-10, 0, 0],
  clavR: [8, -12],
  clavL: [8, -12],
  handR: [-0.06, 0.12, 0.52],
  handL: [-0.06, 0.12, 0.52],
  poleR: [-0.7, -0.6, 0.4],
  poleL: [-0.7, -0.6, 0.4],
  wristL: [-30, 0, 0],
  curlR: [0],
  curlL: [0],
  rootR: [-10, -6, 0],
  rootL: [-10, -6, 0],
  reachR: [-0.1, 0.5, 0.6],
  reachL: [-0.1, 0.5, 0.6],
  bladeR: [0.5, 0.5, 0.3],
  bladeL: [0.5, 0.5, 0.3],
  footL: [0.12, 0, 0, 0, 0],
  footR: [-0.18, 0, 0, 0, 10],
};
const THROWN = {
  hip: [0.2, -0.22, 0],
  hips: [14, 0, 0],
  waist: [10, 0, 0],
  chest: [16, 0, 0],
  neck: [-8, 0, 0],
  head: [-14, 0, 0],
  clavR: [0, 16],
  clavL: [0, 16],
  handR: [0.54, 0.06, -0.06],
  handL: [0.54, 0.06, -0.06],
  rootR: [10, 10, 0],
  rootL: [10, 10, 0],
  reachR: [0.5, 0.3, 0.3],
  reachL: [0.5, 0.3, 0.3],
  bladeR: [0.7, -0.5, -0.1],
  bladeL: [0.7, -0.5, -0.1],
  footL: [0.44, 0, 0, 0, 0],
  footR: [-0.22, 0, 0, -20, 10],
};
const PULLED = {
  ...COILED,
  hip: [-0.16, -0.26, 0],
  hips: [6, 0, 0],
  chest: [-10, 0, 0],
  handR: [0.0, -0.22, 0.3],
  handL: [0.0, -0.22, 0.3],
  curlR: [1],
  curlL: [1],
  footL: [0.44, 0, 0, 14, 0],
  footR: [-0.22, 0, 0, 0, 12],
};
/** Arms wide, the silk leaves both palms at 45 %, and at 66 % she hauls it in with her whole weight. */
const silk = table(REST, [
  [0, REST],
  [0.3, { ...SPREAD, hip: [0, -0.14, 0], chest: [6, 0, 0], handR: [0.2, -0.2, 0.2], handL: [0.2, -0.2, 0.2] }],
  [0.64, SPREAD],
  [0.88, { ...SPREAD, hip: [-0.12, -0.05, 0], chest: [-19, 0, 0] }],
  [0.99, THROWN],
  [1.3, { ...THROWN, hip: [0.21, -0.24, 0] }],
  [1.45, PULLED],
  [1.7, { ...PULLED, hip: [-0.17, -0.27, 0] }],
  [2.2, REST],
]);

/** The limbs of a walking or waiting spider: each feels ahead in turn. */
const astir = (turns, size) => (u) => {
  const key = { ...LIMB_REST };
  for (const [s, k] of [
    ['R', 0],
    ['L', 0.5],
  ]) {
    const w = (u * turns + k) * TAU;
    key[`reach${s}`] = plus(
      { v: LIMB_REST.reachR },
      { v: [0.09 * size * Math.sin(w), 0.1 * size * Math.cos(w), 0.05 * size] },
    ).v;
    key[`blade${s}`] = plus(
      { v: LIMB_REST.bladeR },
      { v: [0.14 * size * Math.sin(w - 0.7), 0.08 * size * Math.cos(w - 0.7), 0] },
    ).v;
    key[`root${s}`] = [2.5 * size * Math.sin(w + 0.4), 0, 0];
  }
  return key;
};
export const broodmother = {
  ...broodmotherBody,
  clips: [
    { name: 'Idle', from: 'Idle', loop: true, over: astir(2, 0.8) },
    { name: 'Walk', from: 'Walk', loop: true, over: astir(1, 1.5) },
    { name: 'Attack', seconds: 1.8, loop: false, hits: [0.846, 1.008], key: stabs },
    { name: 'Cast', seconds: 2.2, loop: false, hits: [0.99, 1.45], key: silk },
    {
      name: 'Death',
      from: 'Die',
      loop: false,
      over: (u) => {
        const k = Math.min(1, u * 1.6);
        const drop = (a, b) => a.map((x, i) => x + (b[i] - x) * k);
        const lie = { reach: [0.05, -0.42, 0.42], blade: [0.42, -0.3, -0.35] };
        return Object.fromEntries(
          ['R', 'L'].flatMap((s) => [
            [`root${s}`, [0, 0, 0]],
            [`reach${s}`, drop(LIMB_REST.reachR, lie.reach)],
            [`blade${s}`, drop(LIMB_REST.bladeR, lie.blade)],
          ]),
        );
      },
    },
  ],
};
