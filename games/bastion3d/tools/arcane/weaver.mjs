// E05R, the weaver between hours: two halves, two hands that never do the same thing. She pulls threads out of the air.
import { TAU, table } from '../duty/keys.mjs';
import { breathe, gait } from '../tide/steps.mjs';
import { weaver as body } from './body-stone.mjs';
import { collapse, dying, flinch } from './shared.mjs';

const REST = {
  hip: [0, -0.01, 0],
  hips: [0, 0, 0],
  waist: [0, 0, 0],
  chest: [-3, 0, 0],
  neck: [0, 0, 0],
  head: [2, 0, 0],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.3, -0.12, 0.12],
  handL: [0.28, -0.34, 0.06],
  poleR: [-0.4, -0.7, 0.8],
  poleL: [-0.4, -0.7, 0.8],
  wristR: [-50, 0, 10],
  wristL: [40, 0, 0],
  curlR: [0.15],
  curlL: [0.3],
  footR: [-0.02, 0, 0, 0, 6],
  footL: [0.02, 0, 0, 0, 6],
};
const LOOP = 6.2;
const idle = table(
  REST,
  [
    [0, {}],
    [1.5, { head: [2, -22, 0], handR: [0.32, -0.02, 0.2], handL: [0.3, -0.4, 0.02] }],
    [3.1, { head: [4, 0, 6], handR: [0.28, -0.3, 0.06], handL: [0.3, -0.1, 0.14], curlR: [0.4], curlL: [0.1] }],
    [4.6, { head: [2, 22, 0], handR: [0.3, -0.34, 0.1], handL: [0.32, 0, 0.2] }],
  ],
  LOOP,
);
const WALK = {
  stride: 0.8,
  duty: 0.64,
  lift: 0.03,
  land: 4,
  push: 14,
  sink: -0.015,
  drop: 0.005,
  sway: 0.008,
  turn: 4,
  lean: 1,
  wide: -0.02,
  toes: 4,
};
const walk = (u) => ({
  ...gait({ ...REST, chest: [-3, 0, 0] }, u, WALK),
  handR: [0.24 + 0.04 * Math.cos(u * TAU), -0.24, 0.16],
  handL: [0.24 - 0.04 * Math.cos(u * TAU), -0.3, 0.16],
});
/** One hand draws the thread, the other plucks it. */
const PLUCK = 0.5;
const pluck = table(REST, [
  [0, REST],
  [
    0.3,
    {
      hips: [0, 16, 0],
      chest: [-4, 18, 0],
      head: [2, -32, 0],
      handL: [0.44, 0.06, 0.02],
      wristL: [0, 0, 0],
      curlL: [0.6],
      handR: [0.1, 0.02, 0.0],
      wristR: [0, 0, 0],
      curlR: [0.7],
      poleR: [-0.8, 0, 0.8],
    },
  ],
  [
    PLUCK,
    {
      hip: [0.05, -0.02, 0],
      hips: [0, -12, 0],
      chest: [0, -16, 0],
      head: [0, 26, 0],
      handR: [0.52, 0.04, 0.06],
      curlR: [0],
      handL: [0.12, -0.16, 0.3],
      curlL: [0.1],
      poleR: [-0.4, -0.7, 0.8],
      footR: [0.1, 0, 0, 0, 6],
    },
  ],
  [0.72, { handR: [0.5, 0, 0.1] }],
  [1.2, REST],
]);
/** Parts her hands from her own face: something steps out of the gap. */
const MIRROR = 0.9;
const mirror = table(REST, [
  [0, REST],
  [
    0.45,
    {
      chest: [4, 0, 0],
      head: [16, 0, 0],
      handR: [0.28, 0.1, -0.14],
      handL: [0.28, 0.1, -0.14],
      wristR: [0, 0, 0],
      wristL: [0, 0, 0],
      curlR: [0],
      curlL: [0],
    },
  ],
  [0.7, { chest: [6, 0, 0] }],
  [
    MIRROR,
    {
      hip: [0, 0.02, 0],
      chest: [-12, 0, 0],
      head: [-8, 0, 0],
      handR: [0.18, 0.12, 0.46],
      handL: [0.18, 0.12, 0.46],
      wristR: [0, 0, -30],
      wristL: [0, 0, -30],
    },
  ],
  [1.25, { handR: [0.14, 0.02, 0.48], handL: [0.14, 0.02, 0.48] }],
  [1.8, REST],
]);
/** Knocks on the ground of another world, and lifts what answers. */
const CALL = [0.55, 1.25];
const call = table(REST, [
  [0, REST],
  [
    0.3,
    {
      hip: [0, 0.02, 0],
      chest: [-10, -8, 0],
      handR: [0.16, 0.44, 0.14],
      wristR: [0, 0, 0],
      curlR: [0.2],
      poleR: [-0.2, -0.4, 1],
    },
  ],
  [
    CALL[0],
    {
      hip: [0.02, -0.14, 0],
      hips: [6, 6, 0],
      chest: [20, 8, 0],
      head: [4, 0, 0],
      handR: [0.42, -0.34, 0.06],
      wristR: [0, 0, -40],
      curlR: [0],
    },
  ],
  [0.8, { chest: [18, 6, 0] }],
  [
    CALL[1],
    {
      hip: [0, 0.03, 0],
      hips: [-2, 0, 0],
      chest: [-14, 0, 0],
      head: [-10, 0, 0],
      handR: [0.3, 0.3, 0.2],
      handL: [0.3, 0.3, 0.2],
      wristR: [-60, 0, 20],
      wristL: [-60, 0, 20],
      curlR: [0.5],
      curlL: [0.5],
    },
  ],
  [1.6, { handR: [0.3, 0.32, 0.22], handL: [0.3, 0.32, 0.22] }],
  [2.1, REST],
]);
/** All forms, back in line: gathers every thread there is, wound tighter and tighter, and pulls. */
const RECALL = [0.9, 2.0];
const spin = (t) => {
  const a = Math.max(0, t - 0.9) * (3 + 4 * Math.max(0, t - 0.9));
  const r = 0.2 * Math.min(1, Math.max(0, (t - 0.9) / 0.2)) * Math.min(1, Math.max(0, (1.86 - t) / 0.15));
  return [Math.sin(a) * r, Math.cos(a) * r];
};
const recallKeys = table(REST, [
  [0, REST],
  [
    0.5,
    {
      chest: [8, 0, 0],
      head: [10, 0, 0],
      handR: [0.3, -0.2, -0.1],
      handL: [0.3, -0.12, -0.1],
      wristR: [0, 0, 0],
      wristL: [0, 0, 0],
    },
  ],
  [
    RECALL[0],
    {
      hip: [0, 0.03, 0],
      chest: [-16, 0, 0],
      head: [-14, 0, 0],
      handR: [0.06, 0.2, 0.46],
      handL: [0.06, 0.2, 0.46],
      wristR: [0, 0, -20],
      wristL: [0, 0, -20],
      curlR: [0],
      curlL: [0],
    },
  ],
  [1.1, { handR: [0.36, 0.04, 0.06], handL: [0.36, 0.04, 0.06], chest: [-6, 0, 0], head: [0, 0, 0] }],
  [
    1.82,
    {
      hip: [0, -0.05, 0],
      chest: [8, 0, 0],
      head: [8, 0, 0],
      handR: [0.32, 0.02, 0],
      handL: [0.32, 0.02, 0],
      curlR: [0.8],
      curlL: [0.8],
    },
  ],
  [
    RECALL[1],
    {
      hip: [-0.04, 0.03, 0],
      hips: [-4, 0, 0],
      chest: [-20, 0, 0],
      head: [-16, 0, 0],
      handR: [-0.04, 0.02, 0.48],
      handL: [-0.04, 0.02, 0.48],
      curlR: [1],
      curlL: [1],
    },
  ],
  [2.4, { handR: [0.0, 0, 0.48], handL: [0, 0, 0.48], chest: [-16, 0, 0] }],
  [3.2, REST],
]);
function recall(t) {
  const k = recallKeys(t);
  const [s, c] = spin(t);
  return {
    ...k,
    handR: [k.handR[0], k.handR[1] + s, k.handR[2] + c * 0.5],
    handL: [k.handL[0], k.handL[1] - s, k.handL[2] - c * 0.5 + Math.abs(c) * 0.5],
  };
}
export const weaver = {
  ...body,
  clips: [
    { name: 'Idle', seconds: LOOP, loop: true, key: (t) => breathe(idle(t), t, 3.1, 0.7) },
    { name: 'Walk', seconds: 0.86, loop: true, stride: WALK.stride, key: (t) => walk(t / 0.86) },
    { name: 'Attack', seconds: 1.2, loop: false, hits: [PLUCK], key: pluck },
    { name: 'Mirror', seconds: 1.8, loop: false, hits: [MIRROR], key: mirror },
    { name: 'Call', seconds: 2.1, loop: false, hits: CALL, key: call },
    { name: 'Ultimate', seconds: 3.2, loop: false, hits: RECALL, key: recall },
    { name: 'Hurt', seconds: 0.5, loop: false, key: flinch(REST, 0.7) },
    dying(collapse(REST)),
  ],
};
