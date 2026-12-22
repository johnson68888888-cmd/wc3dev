// H03, the rot-eyed scout: all bone and sinew under one enormous eye. The eye moves first, the body follows; it slinks,
// freezes, and then is suddenly somewhere else.
import { tread } from './biped.mjs';
import { plus, TAU, table, wave } from './keys.mjs';
import { ease } from './pose.mjs';
import { plant, prowl, quadBones } from './quad.mjs';
import { reweigh } from './rig.mjs';
import { HIT, pounce, scoutFall } from './scout-blow.mjs';
import { scoutRest as REST } from './stances.mjs';

const STANCE = { fore: [0.72, 0.27, 0.12], hind: [-0.47, 0.26, 0.15] };
const pair = (a) => a.map((x) => (Array.isArray(x) ? x : [x]));

export const scout = {
  id: 'H03',
  height: 1.5,
  bones: () => [
    ...quadBones({
      Hips: ['Spine_0', 'Root', 'Spine_1', 'Spine_2', 'Spine_3'],
      Spine: ['Spine_4', 'bone_2', 'Spine_5'],
      Chest: ['Spine_6', 'bone_3', 'Spine_7'],
      Neck: ['Spine_8', 'bone_4', 'Spine_9'],
      Head: ['Head_0', 'bone_44', 'bone_45', 'Head_1', '0_Right_Limb_0'],
      Tail1: ['bone_30', 'bone_31'],
      foreR: pair(['bone_13', 'bone_14', 'bone_15', 'bone_16', 'bone_17']),
      foreL: pair(['bone_7', '0_Left_Limb_0', '0_Left_Limb_1', ['0_Left_Limb_2', '0_Left_Limb_3'], '0_Left_Limb_4']),
      hindR: pair(['1_Right_Limb_0', '1_Right_Limb_1', '1_Right_Limb_2', ['1_Right_Limb_3', '1_Right_Limb_4']]),
      hindL: pair(['1_Left_Limb_0', '1_Left_Limb_1', '1_Left_Limb_2', ['1_Left_Limb_3', '1_Left_Limb_4']]),
    }),
    ['Tail2', 'Tail1', 'bone_32', 'Tail_0'],
    ['Tail3', 'Tail2', 'Tail_1', 'Tail_2'],
    ['Tail4', 'Tail3', 'Tail_3'],
    ['EarR', 'Head', [0.7, 1.24, 0.06]],
    ['EarL', 'Head', [0.7, 1.24, -0.06]],
  ],
  skin(body) {
    plant(body, 0.3);
    const [head, r, l] = ['Head', 'EarR', 'EarL'].map((n) => body.at.get(n));
    reweigh(body, (p, w) => {
      const x = w.get(head);
      const ear = ease(1.2, 1.29, p.y + (0.7 - p.x) * 0.25) * ease(0.86, 0.76, p.x);
      if (!x || !ear) return;
      w.set(head, x * (1 - ear));
      w.set(p.z > 0 ? r : l, x * ear);
    });
  },
  chains: [
    {
      bones: ['Tail1', 'Tail2', 'Tail3', 'Tail4'],
      tip: [-0.98, 0.63, -0.07],
      stiff: 190,
      drag: 20,
      most: 18,
      weight: 0.3,
    },
  ],
  act: (pose, key) => prowl(pose, key, STANCE),
};

const step = (u, g, out) => {
  const [x, y, p] = tread(u, g);
  return [x, y, out, p, 0];
};

const SNEAK = { stride: 1.02, duty: 0.66, lift: 0.13, land: 0, push: 30 };
function sneak(u) {
  const s = Math.sin(u * TAU);
  const c = Math.cos(u * TAU);
  const front = Math.sin((u + 0.09) * TAU);
  const bob = Math.cos((u * 2 - 0.1) * TAU);
  return {
    ...REST,
    hip: [0, -0.2 - 0.01 * bob, 0.018 * s],
    hips: [3, 6 * c, -4 * s],
    spine: [-5, -5 * c, 3 * s],
    chest: [8 - bob, -4 * c, -5 * front],
    // the eye glides on while the shoulders roll beneath it
    neck: [-9 + bob, 2 * c, 3 * front],
    head: [3, 2 * c, 2.5 * front],
    earR: [14 + 4 * Math.cos((u * 2 - 0.2) * TAU), 0, 0],
    earL: [14 + 4 * Math.cos((u * 2 - 0.26) * TAU), 0, 0],
    hindL: step(u, SNEAK, -0.03),
    foreL: step(u - 0.23, SNEAK, -0.05),
    hindR: step(u + 0.5, SNEAK, -0.03),
    foreR: step(u + 0.27, SNEAK, -0.05),
  };
}

/** A flat, hungry gallop: hind feet land nearly together, the back closes like a jaw and flings the forelegs out. */
const RUN = { stride: 2.6, duty: 0.27, lift: 0.24, land: 0, push: 42 };
function run(u) {
  const reach = Math.cos((u - 0.62) * TAU); // 1: stretched, -1: gathered
  const rock = Math.sin((u - 0.02) * TAU);
  return {
    ...REST,
    hip: [-0.02 + 0.05 * reach, -0.15 + 0.035 * Math.cos((u - 0.62) * TAU * 2), 0],
    hips: [-7 * reach - 5 * rock + 3, 2 * rock, 2 * reach],
    spine: [9 * reach - 5, 0, 0],
    chest: [7 * reach + 5 * rock + 4, -2 * rock, -2 * reach],
    neck: [-8 * reach - 6, 0, 0],
    head: [-1 + 3 * rock, 0, 0],
    tail: [-16 - 14 * reach, 0, 0],
    earR: [34 + 8 * rock, -6, 0],
    earL: [34 + 8 * Math.sin((u - 0.07) * TAU), -6, 0],
    hindL: step(u, RUN, -0.04),
    hindR: step(u - 0.09, RUN, -0.04),
    foreR: step(u - 0.45, RUN, -0.07),
    foreL: step(u - 0.57, RUN, -0.07),
  };
}

const idleLoop = 4.4;
const idle = table(
  REST,
  [
    [0, {}],
    [
      0.8,
      { head: [2, 0, 0], neck: [-4, 0, 0], earR: [6, 0, 0], earL: [6, 0, 0], hip: [-0.02, -0.15, 0], chest: [6, 0, 0] },
    ],
    // the eye snaps, then the neck comes along
    [0.94, { head: [0, 24, 8], neck: [-5, 6, 0], earL: [-10, 14, 0], earR: [2, 0, 0] }],
    [1.3, { head: [0, 20, 6], neck: [-6, 16, 0], chest: [5, 3, 0], hip: [-0.02, -0.14, -0.015] }],
    [1.9, { head: [0, 21, 6], neck: [-6, 16, 0], earL: [-8, 12, 0], earR: [2, 0, 0] }],
    [2.03, { head: [4, -26, -8], neck: [-6, 4, 0], earR: [-10, 14, 0], earL: [8, 0, 0] }],
    [2.4, { head: [6, -20, -8], neck: [0, -18, 0], chest: [8, -3, 0], hip: [-0.02, -0.165, 0.015] }],
    [3.0, { head: [7, -21, -8], neck: [1, -18, 0], earR: [-6, 12, 0] }],
    [3.12, { earR: [12, 0, 0] }],
    [
      3.22,
      { earR: [-8, 12, 0], head: [6, -20, -10], neck: [0, -17, 0], chest: [8, -3, 0], hip: [-0.02, -0.165, 0.015] },
    ],
    [
      3.6,
      {
        head: [2, 0, 0],
        neck: [-4, -4, 0],
        earR: [6, 0, 0],
        earL: [6, 0, 0],
        chest: [6, 0, 0],
        hip: [-0.02, -0.15, 0],
      },
    ],
  ],
  idleLoop,
);
const pant = (key, t) => plus(key, { chest: [-0.9 * wave(t, 1.1), 0, 0], hip: [0, 0.005 * wave(t, 1.1), 0] });

/** It rises on straight legs, lifts one paw and rakes the horizon with the eye. */
const HIGH = {
  hip: [-0.05, 0.0, 0],
  hips: [-7, 0, 0],
  spine: [-4, 0, 0],
  chest: [-6, 0, 0],
  neck: [-24, 0, 0],
  head: [18, 0, 0],
  tail: [-24, 0, 0],
  earR: [-22, 12, 0],
  earL: [-22, 12, 0],
  foreR: [0.02, 0.2, 0, -30, 20],
};
const watch = table(REST, [
  [0, REST],
  [0.16, { hip: [-0.03, -0.19, 0], neck: [2, 0, 0], head: [-2, 0, 0] }],
  [0.42, HIGH],
  [0.62, { neck: [-24, 6, 0], head: [18, 34, 6], earL: [-26, 18, 0] }],
  [0.95, { neck: [-24, 22, 0], head: [17, 30, 6], chest: [-6, 5, 0], earL: [-26, 18, 0] }],
  [1.25, { neck: [-24, 22, 0], head: [17, 31, 6], chest: [-6, 5, 0] }],
  [1.4, { neck: [-24, 8, 0], head: [18, -30, -6], earR: [-28, 18, 0], earL: [-18, 8, 0] }],
  [1.8, { neck: [-24, -24, 0], head: [16, -32, -7], chest: [-6, -6, 0] }],
  [2.15, { ...HIGH, neck: [-24, -24, 0], head: [16, -33, -7], chest: [-6, -6, 0] }],
  [2.6, REST],
]);

scout.clips = [
  { name: 'Idle', seconds: idleLoop, loop: true, key: (t) => pant(idle(t), t) },
  { name: 'Walk', seconds: 0.7, loop: true, stride: SNEAK.stride, key: (t) => sneak(t / 0.7) },
  { name: 'Run', seconds: 0.5667, loop: true, stride: RUN.stride, key: (t) => run(t / 0.5667) },
  { name: 'Watch', seconds: 2.6, loop: false, key: watch },
  { name: 'Attack', seconds: 0.8, loop: true, hits: [HIT], key: pounce },
  { name: 'Death', seconds: 1.6, loop: false, floor: true, key: scoutFall },
];
