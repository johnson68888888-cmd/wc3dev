// PB, the silent priest: walks as if under water. The staff leads, sleeves and bands arrive after it.
import { TAU, table, wave } from '../duty/keys.mjs';
import { priestBody } from './priest-body.mjs';
import { breathe, gait } from './steps.mjs';

const REST = {
  hip: [0, -0.03, 0],
  hips: [0, -8, 0],
  waist: [0, 0, 0],
  chest: [2, -6, 0],
  neck: [0, 0, 0],
  head: [3, 12, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.32, -0.3, 0.16],
  handL: [0.2, -0.46, 0.12],
  poleR: [-0.7, -0.5, 0.6],
  poleL: [-0.7, -0.5, 0.6],
  wristL: [0, 0, 0],
  curlL: [0.25],
  haft: [0.05, 0.99, 0.06],
  footR: [-0.07, 0, 0.0, 0, 12],
  footL: [0.07, 0, 0.0, 0, 6],
};
const LOOP = 5.2;
const idle = table(
  REST,
  [
    [0, {}],
    [1.6, { head: [6, 0, 3], handL: [0.3, -0.36, 0.08], curlL: [0.1] }],
    [2.8, { head: [4, -10, 0], handL: [0.31, -0.33, 0.06], wristL: [0, 0, -14], curlL: [0.05] }],
    [4.2, { head: [2, 6, -2], handL: [0.22, -0.45, 0.12] }],
  ],
  LOOP,
);
const WALK = {
  stride: 1.25,
  duty: 0.63,
  lift: 0.07,
  land: 14,
  push: 30,
  sink: -0.035,
  drop: 0.012,
  sway: 0.022,
  turn: 6,
  lean: 2,
  wide: -0.03,
  toes: 5,
};
const walkLoop = 0.96;
function walk(u) {
  const c = Math.cos(u * TAU);
  const key = gait({ ...REST, chest: [2, 0, 0], head: [2, 0, 0] }, u, WALK);
  return {
    ...key,
    handR: [0.34 - 0.03 * c, -0.29 + 0.012 * Math.cos(u * TAU * 2), 0.15],
    haft: [0.12, 0.99, 0.05],
    handL: [0.1 + 0.12 * c, -0.5, 0.13],
  };
}

/** The staff draws a half circle, the pearl leaves its horns as the wrist snaps over. */
const PEARL = 0.88;
const cast = table(REST, [
  [0, REST],
  [
    0.5,
    {
      hip: [-0.07, -0.07, 0.03],
      hips: [-2, -28, 0],
      waist: [-2, -8, 0],
      chest: [-8, -18, 2],
      head: [2, 36, 0],
      clavR: [8, -6],
      handR: [0.02, 0.02, 0.36],
      haft: [-0.5, 0.85, 0.2],
      handL: [0.44, -0.16, 0.02],
      wristL: [0, 0, -20],
      footR: [-0.16, 0, 0.02, 0, 24],
      footL: [0.1, 0, 0, 0, 4],
    },
  ],
  [
    0.74,
    {
      hip: [-0.08, -0.08, 0.03],
      hips: [-2, -31, 0],
      chest: [-9, -20, 2],
      head: [2, 40, 0],
      handR: [-0.02, 0.05, 0.37],
      haft: [-0.6, 0.8, 0.22],
      handL: [0.46, -0.13, 0],
      footL: [0.2, 0.05, 0, 8, 4],
    },
  ],
  [
    PEARL,
    {
      hip: [0.12, -0.1, -0.02],
      hips: [6, 12, 0],
      waist: [5, 6, 0],
      chest: [12, 14, -2],
      head: [-10, -18, 0],
      clavR: [2, 14],
      handR: [0.5, -0.08, 0.04],
      haft: [0.78, 0.6, 0.02],
      handL: [-0.12, -0.4, 0.3],
      wristL: [0, 0, 0],
      footL: [0.32, 0, 0, 0, 3],
      footR: [-0.16, 0, 0.02, -26, 22],
    },
  ],
  [1.0, { hip: [0.13, -0.11, -0.02], chest: [14, 17, -2], handR: [0.5, -0.14, 0], haft: [0.86, 0.48, -0.04] }],
  [
    1.32,
    {
      hip: [0.05, -0.06, 0],
      hips: [2, 2, 0],
      waist: [1, 2, 0],
      chest: [5, 2, 0],
      head: [0, 0, 0],
      handR: [0.4, -0.24, 0.12],
      haft: [0.35, 0.93, 0.05],
      footL: [0.2, 0.04, 0, 4, 5],
      footR: [-0.12, 0, 0.02, -8, 16],
      handL: [0.1, -0.46, 0.18],
    },
  ],
  [1.6, REST],
]);
/** Staff set down, both arms open upward: the water rises with them and goes where the free hand sends it. */
const HEAL = 1.0;
const heal = table(REST, [
  [0, REST],
  [
    0.35,
    {
      hip: [0.02, -0.12, 0],
      hips: [6, 0, 0],
      chest: [14, 0, 0],
      head: [16, 0, 0],
      handR: [0.36, -0.36, 0.14],
      haft: [0.02, 0.99, 0.02],
      handL: [0.34, -0.5, 0.0],
      curlL: [0.6],
    },
  ],
  [
    0.85,
    {
      hip: [-0.02, 0.0, 0],
      hips: [-3, 6, 0],
      waist: [-4, 0, 0],
      chest: [-14, 6, 0],
      neck: [-3, 0, 0],
      head: [-12, -6, 0],
      clavR: [12, 0],
      clavL: [14, 0],
      handR: [0.4, 0.06, 0.2],
      haft: [0.02, 0.99, 0.08],
      handL: [0.24, 0.4, 0.24],
      wristL: [0, 0, 20],
      curlL: [0],
      poleL: [-0.2, -0.4, 1],
    },
  ],
  [
    HEAL,
    {
      hip: [0.06, -0.05, 0],
      hips: [2, -14, 0],
      chest: [4, -16, 0],
      head: [-2, 14, 0],
      clavL: [4, 14],
      handR: [0.4, 0, 0.18],
      handL: [0.55, 0.02, 0.0],
      wristL: [0, 0, -30],
      curlL: [0],
      footL: [0.14, 0, 0, 0, 5],
    },
  ],
  [
    1.55,
    { hip: [0.06, -0.05, 0], chest: [3, -17, 0], head: [-2, 16, 0], handL: [0.56, 0.0, 0.02], wristL: [0, 0, -24] },
  ],
  [2.0, REST],
]);
const hurt = table(REST, [
  [0, REST],
  [
    0.08,
    {
      hip: [-0.1, -0.05, 0.03],
      hips: [-5, -10, 3],
      chest: [-14, -20, 6],
      head: [14, 26, 6],
      handL: [0.34, -0.2, 0.2],
      footR: [-0.2, 0, 0.02, 0, 16],
    },
  ],
  [0.24, { hip: [-0.08, -0.08, 0.02], chest: [6, -12, 3], head: [6, 16, 2] }],
  [0.5, REST],
]);
const fall = table(REST, [
  [0, REST],
  [0.16, { hip: [-0.1, -0.05, 0], chest: [-18, -10, 0], head: [-14, 10, 0] }],
  [
    0.62,
    {
      hip: [-0.05, -0.42, 0],
      hips: [6, 10, 0],
      chest: [22, 10, 0],
      head: [26, 0, 0],
      handR: [0.4, 0.05, 0.05],
      haft: [0.1, 0.99, 0.1],
      footR: [-0.34, 0.03, 0, -50, 6],
      footL: [-0.05, 0.02, 0, -20, 6],
    },
  ],
  [
    1.0,
    {
      hip: [-0.02, -0.56, 0.02],
      hips: [12, 14, 4],
      chest: [30, 12, 4],
      head: [34, 0, 6],
      footR: [-0.42, 0.06, 0, -74, 6],
      footL: [-0.38, 0.06, 0, -70, 6],
      handL: [0.3, -0.42, 0.1],
    },
  ],
  [
    1.5,
    {
      hip: [0.2, -0.86, 0.2],
      hips: [50, 20, 62],
      waist: [0, 0, 0],
      chest: [10, 6, 14],
      head: [10, 0, 14],
      handR: [0.5, 0.05, 0.2],
      haft: [0.5, 0.2, 0.7],
      handL: [0.4, -0.2, 0.05],
      footR: [-0.4, 0.05, 0.1, -70, 6],
      footL: [-0.3, 0.15, 0, -70, 6],
    },
  ],
  [1.62, { hip: [0.2, -0.9, 0.24], hips: [56, 20, 72] }],
  [2.1, { hip: [0.2, -0.9, 0.24], hips: [56, 20, 74], chest: [12, 6, 10] }],
]);
export const priest = {
  ...priestBody,
  clips: [
    {
      name: 'Idle',
      seconds: LOOP,
      loop: true,
      key: (t) => ({ ...breathe(idle(t), t, 2.6, 0.8), haft: [0.05 + 0.02 * wave(t, 2.6), 0.99, 0.06] }),
    },
    { name: 'Walk', seconds: walkLoop, loop: true, stride: WALK.stride, key: (t) => walk(t / walkLoop) },
    { name: 'Attack', seconds: 1.6, loop: false, hits: [PEARL], key: cast },
    { name: 'Heal', seconds: 2, loop: false, hits: [HEAL], key: heal },
    { name: 'Hurt', seconds: 0.5, loop: false, key: hurt },
    {
      name: 'Death',
      seconds: 2.1,
      loop: false,
      floor: true,
      limp: { down: 1.55, limbs: ['ArmR', 'ArmL', 'CalfR', 'CalfL'] },
      key: fall,
    },
  ],
};
