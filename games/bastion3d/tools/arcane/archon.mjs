// E03R, the arcane archon: a walking court of law in stone. It turns at the hips, and the ground answers each step.

import { table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { idle, LOOP, REST, WALK, walk } from './archon-stand.mjs';
import { archon as body } from './body-stone.mjs';
import { flinch } from './shared.mjs';

/** A straight blow with the hip behind it. */
const FIST = 0.7;
const fist = table(REST, [
  [0, REST],
  [
    0.42,
    {
      hip: [-0.12, -0.12, 0.04],
      hips: [-2, -34, 0],
      waist: [0, -8, 0],
      chest: [0, -30, 0],
      head: [0, 62, 0],
      clavR: [4, -8],
      handR: [-0.22, -0.1, 0.34],
      poleR: [-0.8, 0.2, 0.6],
      curlR: [1],
      handL: [0.5, -0.16, 0.04],
      curlL: [0.2],
      footL: [0.26, 0.09, 0.02, 6, 6],
    },
  ],
  [0.58, { handR: [-0.27, -0.06, 0.35], chest: [0, -34, 0], footL: [0.3, 0.07, 0.02, 0, 6] }],
  [
    0.64,
    {
      hips: [2, -4, 0],
      chest: [7, -4, 0],
      head: [-4, 6, 0],
      handR: [0.24, -0.16, 0.36],
      poleR: [-0.8, 0.1, 0.8],
      curlR: [1],
      handL: [0.2, -0.32, 0.22],
    },
  ],
  [
    FIST,
    {
      hip: [0.2, -0.16, -0.03],
      hips: [6, 26, 0],
      waist: [4, 8, 0],
      chest: [14, 26, 0],
      head: [-8, -50, 0],
      clavR: [2, 14],
      handR: [0.72, -0.1, -0.02],
      curlR: [1],
      handL: [-0.16, -0.4, 0.34],
      curlL: [1],
      footL: [0.4, 0, 0.02, 0, 6],
      footR: [-0.2, 0, 0.03, -20, 22],
    },
  ],
  [0.95, { handR: [0.68, -0.18, 0], chest: [16, 28, 0] }],
  [1.6, REST],
]);
/** Slab in front, flat hand down: the law cuts the ground in two. */
const LAW = 0.95;
const law = table(REST, [
  [0, REST],
  [
    0.5,
    {
      hip: [-0.04, 0, 0],
      hips: [-2, 0, 0],
      chest: [-12, 0, 0],
      head: [2, 0, 0],
      handL: [0.5, 0.16, -0.02],
      poleL: [-0.2, -0.7, 0.7],
      curlL: [0],
      wristL: [0, 0, -30],
      handR: [0.1, 0.5, 0.36],
      poleR: [-0.4, -0.3, 0.9],
      curlR: [0],
    },
  ],
  [0.8, { handR: [-0.04, 0.6, 0.3], chest: [-17, -6, 0] }],
  [
    LAW,
    {
      hip: [0.16, -0.2, 0],
      hips: [12, 6, 0],
      waist: [6, 0, 0],
      chest: [28, 8, 0],
      head: [-24, -8, 0],
      handR: [0.6, -0.36, 0],
      handL: [0.3, -0.24, 0.3],
      footL: [0.32, 0, 0.02, 0, 6],
      footR: [-0.2, 0, 0.03, -16, 16],
    },
  ],
  [1.3, { chest: [26, 8, 0], hip: [0.15, -0.19, 0] }],
  [2.1, REST],
]);
/** Shoulder down, and through them. A run of its own: legs keep going while it moves. */
const CHARGE = [0.55, 1.35];
function charge(t) {
  const k = chargeKeys(t);
  const run = Math.min(1, Math.max(0, (t - 0.5) / 0.12)) * Math.min(1, Math.max(0, (1.4 - t) / 0.12));
  if (run <= 0) return k;
  const g = gait({ ...REST, chest: k.chest, head: k.head }, ((t - 0.5) / 0.42) % 1, {
    ...WALK,
    stride: 1.3,
    duty: 0.52,
    lift: 0.2,
    push: 30,
  });
  const mix = (a, b) => a.map((x, i) => x + (b[i] - x) * run);
  return { ...k, footR: mix(k.footR, g.footR), footL: mix(k.footL, g.footL) };
}
const chargeKeys = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [-0.18, -0.2, 0],
      hips: [8, -20, 0],
      chest: [20, -24, 0],
      head: [-16, 40, 0],
      handR: [0.1, -0.5, 0.3],
      handL: [0.36, -0.2, -0.1],
      curlR: [1],
      curlL: [1],
      footR: [-0.3, 0, 0.04, -10, 20],
    },
  ],
  [
    CHARGE[0],
    {
      hip: [0.1, -0.18, 0],
      hips: [16, 24, 0],
      chest: [24, 26, 0],
      head: [-28, -46, 0],
      handR: [0.42, -0.1, -0.14],
      handL: [-0.2, -0.5, 0.3],
      clavR: [10, 16],
    },
  ],
  [1.3, { hip: [0.12, -0.18, 0], hips: [16, 24, 0], chest: [26, 28, 0] }],
  [
    CHARGE[1],
    {
      hip: [0.2, -0.16, 0],
      hips: [6, -14, 0],
      chest: [6, -20, 0],
      head: [-6, 30, 0],
      handR: [0.4, 0.2, 0.5],
      handL: [-0.1, -0.4, 0.4],
      footL: [0.36, 0, 0.02, 0, 6],
      footR: [-0.2, 0, 0.03, -10, 14],
    },
  ],
  [2.1, REST],
]);
/** Raises both fists: pillars of the court come down around them, then the verdict itself. */
const COURT = [1.0, 2.2];
const court = table(REST, [
  [0, REST],
  [
    0.6,
    {
      hip: [0, -0.2, 0],
      hips: [10, 0, 0],
      chest: [26, 0, 0],
      head: [-6, 0, 0],
      handR: [0.3, -0.6, 0.12],
      handL: [0.3, -0.6, 0.12],
      curlR: [1],
      curlL: [1],
    },
  ],
  [
    COURT[0],
    {
      hip: [0, 0.02, 0],
      hips: [-4, 0, 0],
      chest: [-20, 0, 0],
      head: [-16, 0, 0],
      handR: [0.2, 0.42, 0.46],
      handL: [0.2, 0.42, 0.46],
      poleR: [-0.4, -0.3, 0.9],
      poleL: [-0.4, -0.3, 0.9],
      curlR: [0],
      curlL: [0],
    },
  ],
  [1.6, { chest: [-22, 0, 0], handR: [0.1, 0.56, 0.2], handL: [0.1, 0.56, 0.2], curlR: [1], curlL: [1] }],
  [1.98, { chest: [-25, 0, 0], head: [6, 0, 0], handR: [0.04, 0.6, 0.12], handL: [0.04, 0.6, 0.12] }],
  [
    COURT[1],
    {
      hip: [0.12, -0.3, 0],
      hips: [16, 0, 0],
      waist: [8, 0, 0],
      chest: [36, 0, 0],
      head: [-32, 0, 0],
      handR: [0.52, -0.42, 0.08],
      handL: [0.52, -0.42, 0.08],
      footR: [-0.06, 0, 0.06, 0, 14],
      footL: [0.1, 0, 0.06, 0, 12],
    },
  ],
  [2.7, { chest: [34, 0, 0] }],
  [3.6, REST],
]);
/** Its lights go out: on one knee, then the whole court comes down forwards. */
const fall = table(REST, [
  [0, REST],
  [0.3, { chest: [-10, -12, 0], head: [10, 20, 0], hip: [-0.06, -0.08, 0] }],
  [
    0.9,
    {
      hip: [0.02, -0.42, 0],
      hips: [10, 8, 0],
      chest: [24, 10, 4],
      head: [30, 0, 0],
      handR: [0.4, -0.5, 0.16],
      handL: [0.1, -0.64, 0.2],
      footR: [-0.4, 0.04, 0.02, -56, 8],
      footL: [0.18, 0, 0.03, 0, 8],
    },
  ],
  [1.5, { chest: [28, 10, 4], hip: [0.04, -0.44, 0] }],
  [
    2.1,
    {
      hip: [0.24, -0.72, 0],
      hips: [66, 6, 4],
      waist: [6, 0, 0],
      chest: [10, 6, 0],
      head: [-6, 24, 0],
      handR: [0.16, 0.56, 0.26],
      handL: [0.06, 0.44, 0.36],
      footR: [-0.42, 0.06, 0.02, -70, 8],
      footL: [-0.3, 0.06, 0.03, -70, 8],
    },
  ],
  [2.6, { hip: [0.26, -0.75, 0], hips: [70, 6, 4] }],
]);
export const archon = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 2.5, 0.6) },
    { name: 'Walk', seconds: 1.3, loop: true, stride: WALK.stride, key: (t) => walk(t / 1.3) },
    { name: 'Attack', seconds: 1.6, loop: false, hits: [FIST], key: fist },
    { name: 'Law', seconds: 2.1, loop: false, hits: [LAW], key: law },
    { name: 'Charge', seconds: 2.1, loop: false, hits: CHARGE, key: charge },
    { name: 'Ultimate', seconds: 3.6, loop: false, hits: COURT, key: court },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST, 0.4) },
    {
      name: 'Death',
      seconds: 2.6,
      loop: false,
      floor: true,
      limp: { down: 2.05, limbs: ['ArmR', 'ArmL', 'CalfR', 'CalfL'] },
      key: fall,
    },
  ],
};
