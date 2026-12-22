// H02, the carrion hauler: a bear-heavy beast that rolls from side to side, sags under its load and hits with the
// shoulder.
import { tread } from './biped.mjs';
import { charge, HIT, haulerFall } from './hauler-blow.mjs';
import { plus, TAU, table, wave } from './keys.mjs';
import { plant, prowl, quadBones } from './quad.mjs';
import { haulerRest as REST } from './stances.mjs';

const STANCE = { fore: [0.62, 0.42, 0.27], hind: [-0.66, 0.36, 0.3] };

export const hauler = {
  id: 'H02',
  height: 1.6,
  ahead: 'z',
  pack: { id: 'H02L', height: 0.52 },
  bones: () => [
    ...quadBones({
      Hips: [[-0.5, 1.08, 0], 'Root', 'bone_30'],
      Spine: ['Spine_0', 'bone_31', 'bone_32'],
      Chest: ['Spine_1', 'bone_23'],
      Neck: ['Spine_2'],
      Head: ['Head_0', 'Head_1'],
      Tail1: ['bone_5', 'bone_28'],
      foreR: [['bone_13'], ['0_Right_Limb_0'], ['0_Right_Limb_1'], ['0_Right_Limb_2'], ['0_Right_Limb_3']],
      foreL: [['0_Left_Limb_0'], ['0_Left_Limb_1'], ['0_Left_Limb_2'], ['0_Left_Limb_3'], ['0_Left_Limb_4']],
      hindR: [['1_Right_Limb_0'], ['1_Right_Limb_1'], ['1_Right_Limb_2'], ['1_Right_Limb_3']],
      hindL: [['1_Left_Limb_0'], ['1_Left_Limb_1'], ['1_Left_Limb_2'], ['1_Left_Limb_3']],
    }),
    ['Jaw', 'Head', 'bone_12'],
    ['Tail2', 'Tail1', 'bone_6', 'bone_29'],
    ['Load', 'Spine', [-0.13, 1.36, 0]],
  ],
  skin: (body) => plant(body, 0.3),
  chains: [{ bones: ['Tail1', 'Tail2'], tip: [-1.2, 1.2, 0], stiff: 160, drag: 5, most: 40, weight: 0.4 }],
  act: (pose, key) => prowl(pose, key, STANCE),
};

const LADEN = { hip: [0, -0.07, 0], chest: [4, 0, 0], spine: [-3, 0, 0], neck: [9, 0, 0], head: [-3, 0, 0] };

const GAIT = { stride: 1.1, duty: 0.66, lift: 0.13, land: 0, push: 30 };
const HAUL = { stride: 0.92, duty: 0.72, lift: 0.085, land: 0, push: 24 };
const step = (u, g, out) => {
  const [x, y, p] = tread(u, g);
  return [x, y, out, p, 0];
};
function walk(u, g, base, sway) {
  const s = Math.sin(u * TAU);
  const c = Math.cos(u * TAU);
  // each forefoot takes the weight in turn; the haunches answer a quarter later
  const front = Math.sin((u + 0.09) * TAU);
  const bob = Math.cos((u * 2 - 0.12) * TAU);
  return {
    ...base,
    hip: [base.hip[0], base.hip[1] - 0.014 * bob, 0.035 * sway * s],
    hips: [base.hips[0] + 1.2 * bob, 4.5 * c, -3.4 * sway * s],
    spine: [base.spine[0], -3 * c, 1.5 * sway * s],
    chest: [base.chest[0] - 1.6 * bob, base.chest[1] - 4 * c, -4 * sway * front],
    neck: [base.neck[0] + 3.5 * bob, base.neck[1] + 4 * c, base.neck[2] + 3 * front],
    head: [
      base.head[0] - 2.2 * Math.cos((u * 2 - 0.2) * TAU),
      base.head[1] + 3 * Math.cos((u - 0.06) * TAU),
      base.head[2],
    ],
    jaw: [3 + 3 * wave(u, 1), 0, 0],
    load: [
      1.8 * Math.cos((u * 2 - 0.3) * TAU),
      -3.5 * sway * Math.sin((u - 0.1) * TAU),
      0.01 * Math.cos((u * 2 - 0.32) * TAU),
    ],
    hindL: step(u, g, 0),
    foreL: step(u - 0.23, g, -0.02),
    hindR: step(u + 0.5, g, 0),
    foreR: step(u + 0.27, g, -0.02),
  };
}

const idleLoop = 5.2;
const idle = table(
  REST,
  [
    [0, {}],
    [0.7, { neck: [4, -9, 2], head: [-6, -13, 4], jaw: [0, 0, 0], hip: [0, -0.05, 0], chest: [2, -2, 0] }],
    [1.4, { neck: [16, -14, 2], head: [6, -18, 4], hip: [0.01, -0.06, 0.02], chest: [4, -4, -1] }],
    [1.62, { neck: [17, -10, 2], head: [2, -13, 3], jaw: [5, 0, 0] }],
    [1.82, { neck: [16, -4, 2], head: [7, -6, 4], jaw: [1, 0, 0] }],
    [2.1, { neck: [17, 0, 2], head: [3, -2, 4], jaw: [5, 0, 0], hip: [0.01, -0.06, 0.02], chest: [4, 0, -1] }],
    [2.9, { neck: [-6, -12, 0], head: [-14, -12, 0], jaw: [0, 0, 0], hip: [0, -0.045, -0.025], chest: [0, -2, 1] }],
    // shakes the flies off
    [3.35, { neck: [-4, -12, 0], head: [-12, -12, 0] }],
    [3.47, { neck: [-2, -9, -9], head: [-10, -10, -14], chest: [0, -2, -2] }],
    [3.6, { neck: [-2, -11, 10], head: [-10, -14, 18], jaw: [9, 0, 0], chest: [0, -2, 3] }],
    [3.73, { neck: [-2, -9, -8], head: [-10, -10, -12], chest: [0, -2, -2] }],
    [3.86, { neck: [-2, -10, 6], head: [-9, -14, 11], jaw: [6, 0, 0], chest: [1, -2, 2] }],
    [4.15, { neck: [2, -9, 2], head: [-7, -13, 4], jaw: [0, 0, 0], chest: [2, -2, 0], hip: [0, -0.05, -0.02] }],
  ],
  idleLoop,
);
const breathe = (key, t, period = 2.6) =>
  plus(key, {
    chest: [-0.8 * wave(t, period), 0, 0],
    hip: [0, 0.006 * wave(t, period), 0],
    neck: [1.2 * wave(t, period, -0.1), 0, 0],
  });

const LAID = plus({ ...REST, load: [0, 0, 0] }, LADEN);
const ladenIdle = (t) =>
  plus(breathe(plus(idle(t), LADEN), t, 1.3), { load: [0.8 * wave(t, 1.3, -0.1), 0, 0.006 * wave(t, 1.3, -0.1)] });

/** He kneels under the load, takes the blow of its weight and heaves himself up. */
const take = table({ ...REST, load: [0, 0, 0] }, [
  [0, { ...REST, load: [0, 0, 0.0] }],
  [0.34, { hip: [-0.02, -0.24, 0], hips: [-2, 0, 0], chest: [6, -2, 0], neck: [4, -9, 2], head: [-14, -20, 4] }],
  [0.5, { hip: [-0.02, -0.25, 0], load: [0, 0, 0.16] }],
  [
    0.62,
    {
      hip: [-0.03, -0.35, 0],
      hips: [2, 0, 1],
      chest: [8, -2, 0],
      neck: [2, -9, 2],
      head: [-10, -13, 4],
      jaw: [14, 0, 0],
      load: [2, 0, -0.03],
    },
  ],
  [0.82, { hip: [-0.02, -0.32, 0.02], chest: [7, -2, 1], neck: [2, -9, 2], jaw: [8, 0, 0], load: [0, 2, 0.01] }],
  [
    1.25,
    {
      hip: [0.02, -0.16, -0.02],
      hips: [6, 0, -2],
      chest: [6, -2, -2],
      neck: [2, -9, 2],
      head: [-12, -13, 4],
      jaw: [5, 0, 0],
      load: [1, -3, 0],
    },
  ],
  [1.7, LAID],
]);
/** Down on the belly, a roll of the shoulders, and the bundle slides off his right flank. */
const drop = table(LAID, [
  [0, LAID],
  [
    0.4,
    {
      hip: [-0.02, -0.3, 0],
      hips: [0, 0, 0],
      chest: [8, -2, 0],
      neck: [14, -9, 2],
      head: [-8, -13, 4],
      load: [0, 0, 0],
    },
  ],
  [0.56, { hip: [-0.02, -0.3, -0.04], hips: [0, 0, -6], spine: [-2, 0, -4], chest: [7, -2, -5], load: [0, -4, 0] }],
  [
    0.74,
    {
      hip: [-0.01, -0.25, 0.06],
      hips: [0, 0, 11],
      spine: [-1, 0, 8],
      chest: [4, -2, 10],
      neck: [4, -14, -4],
      jaw: [10, 0, 0],
      load: [0, 14, 0.02],
    },
  ],
  [
    1.0,
    {
      hip: [0, -0.12, 0],
      hips: [0, 0, -3],
      spine: [0, 0, -2],
      chest: [1, -2, -3],
      neck: [-4, -9, 2],
      head: [-10, -13, 4],
      jaw: [3, 0, 0],
    },
  ],
  [1.4, { ...REST, load: [0, 14, 0.02] }],
]);

hauler.clips = [
  { name: 'Idle', seconds: idleLoop, loop: true, key: (t) => breathe(idle(t), t) },
  { name: 'Walk', seconds: 0.9167, loop: true, stride: GAIT.stride, key: (t) => walk(t / 0.9167, GAIT, REST, 1) },
  { name: 'IdleLoaded', seconds: idleLoop, loop: true, key: ladenIdle },
  {
    name: 'WalkLoaded',
    seconds: 0.7667,
    loop: true,
    stride: HAUL.stride,
    key: (t) => walk(t / 0.7667, HAUL, LAID, 1.35),
  },
  { name: 'Load', seconds: 1.7, loop: false, hits: [0.6], key: take },
  { name: 'Unload', seconds: 1.4, loop: false, hits: [0.74], key: drop },
  { name: 'Attack', seconds: 2, loop: true, hits: [HIT], key: charge },
  { name: 'Death', seconds: 1.9, loop: false, floor: true, key: haulerFall },
];
