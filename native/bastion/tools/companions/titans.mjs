// Upright companions. The hips lead, the waist and the chest follow, and the arm arrives last. Feet are solved on the
// ground.
import { Vector3 } from 'three';
import { keyed, limb, Pose, turn } from './limbs.mjs';
import { mount } from './saddle.mjs';
import { crest, smooth, TAU } from './skeleton.mjs';

const build = {
  // shoulder, elbow, palm, wrist, hip, knee, boot, then heights of waist, ribs and neck
  ossuary: [
    [0.117, 0.779, 0.0],
    [0.181, 0.634, 0.013],
    [0.23, 0.486, 0.057],
    0.538,
    0.549,
    0.323,
    0.088,
    0.59,
    0.67,
    0.832,
  ],
  rider: [
    [0.108, 0.755, 0.0],
    [0.169, 0.617, 0.036],
    [0.212, 0.468, 0.064],
    0.505,
    0.518,
    0.257,
    0.08,
    0.58,
    0.66,
    0.803,
  ],
  vajra: [
    [0.137, 0.743, 0.0],
    [0.224, 0.596, 0.035],
    [0.252, 0.463, 0.078],
    0.511,
    0.502,
    0.26,
    0.08,
    0.575,
    0.66,
    0.835,
  ],
};
const STEP = 0.539;
const PLANT = 0.604;

// time | up, forward, hip turn, hip lean | waist lean, turn | chest lean, turn, tilt | head lean, turn
//      | right arm forward, out, elbow | left arm forward, out, elbow | feet back, toes down
const REST = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -0.13, 0.02, -0.2, -0.04, 0.02, -0.22];
const cleave = [
  [0, ...REST],
  [0.19, -0.022, -0.015, 0.1, -0.02, -0.02, 0.12, -0.05, 0.15, 0, 0.06, -0.24, -1.05, 0.14, -0.75, -0.55, 0.1, -0.7],
  [0.36, 0.002, -0.032, 0.14, -0.06, -0.1, 0.21, -0.13, 0.3, -0.06, 0.16, -0.44, -2.5, 0.18, -0.85, -0.9, 0.14, -0.9],
  [0.455, -0.022, 0.024, -0.02, 0.05, 0.07, 0.03, 0.04, 0.12, 0, 0.02, -0.12, -2.12, 0.04, -0.55, -0.35, 0.16, -1],
  [
    0.54, -0.0685, 0.046, -0.12, 0.1, 0.175, -0.18, 0.185, -0.26, 0.02, -0.24, 0.32, -1.142, -0.24, -0.32, 0.24, 0.2,
    -0.85,
  ],
  [
    0.565, -0.0685, 0.046, -0.12, 0.1, 0.175, -0.18, 0.185, -0.26, 0.02, -0.24, 0.32, -1.142, -0.24, -0.32, 0.24, 0.2,
    -0.85,
  ],
  [0.67, -0.0745, 0.042, -0.12, 0.12, 0.2, -0.18, 0.2, -0.25, 0.02, -0.3, 0.3, -1.112, -0.24, -0.3, 0.22, 0.2, -0.8],
  [1, ...REST],
];
const fist = [
  [0, ...REST],
  [0.19, -0.03, -0.025, 0.12, -0.01, 0.02, 0.14, -0.02, 0.18, 0, 0.02, -0.28, -0.1, 0.34, -1.2, -0.75, 0.2, -0.9],
  [0.36, -0.042, -0.045, 0.18, -0.03, -0.03, 0.24, -0.08, 0.34, 0.05, 0.08, -0.56, 0.42, 0.4, -1.95, -1.05, 0.22, -0.8],
  [0.455, -0.045, 0.02, -0.03, 0.05, 0.06, 0, 0.05, 0.06, 0, 0.02, -0.06, -0.35, 0.26, -1.55, -0.55, 0.26, -1.2],
  [
    0.54, -0.062, 0.066, -0.2, 0.09, 0.15, -0.22, 0.15, -0.32, -0.03, -0.18, 0.46, -1.28, -0.12, -0.2, 0.42, 0.28,
    -1.55,
  ],
  [0.66, -0.066, 0.06, -0.19, 0.09, 0.16, -0.21, 0.16, -0.3, -0.03, -0.2, 0.44, -1.22, -0.12, -0.24, 0.4, 0.28, -1.5],
  [1, ...REST],
];
const recoil = [
  [0, ...REST],
  [0.22, -0.035, -0.04, 0.1, -0.06, -0.12, 0.14, -0.17, 0.2, 0.08, -0.16, -0.12, -0.2, 0.42, -0.75, -0.7, 0.3, -1.15],
  [0.5, -0.03, -0.01, 0.03, 0.03, 0.07, 0.04, 0.08, 0.04, 0.02, 0.08, 0, -0.2, 0.16, -0.4, -0.34, 0.14, -0.6],
  [1, ...REST],
];
const rising = [
  [0, -0.17, -0.02, 0.04, 0.18, 0.24, 0.06, 0.26, 0.06, 0, 0.26, 0, -0.75, 0.08, -0.5, -0.95, 0.1, -0.7],
  [0.22, -0.16, -0.02, 0.04, 0.18, 0.23, 0.06, 0.25, 0.06, 0, 0.24, 0, -0.75, 0.08, -0.5, -0.95, 0.1, -0.7],
  [0.62, -0.005, 0, -0.02, -0.02, -0.06, -0.04, -0.12, -0.06, 0, -0.16, 0, 0.16, 0.24, -0.35, 0.18, 0.24, -0.35],
  [0.82, -0.004, 0, 0, 0.005, 0.01, 0, 0.015, 0, 0, 0.03, 0, -0.16, 0.04, -0.22, -0.07, 0.04, -0.24],
  [1, ...REST],
];
const falling = [
  [0, ...REST],
  [0.16, -0.02, -0.03, 0.08, -0.06, -0.12, 0.1, -0.16, 0.14, 0.05, -0.2, 0, -0.4, 0.4, -0.5, -0.5, 0.4, -0.5],
  [0.46, -0.27, 0.05, 0.05, 0.1, 0.22, 0.06, 0.24, 0.06, 0.08, 0.36, 0, 0.05, 0.1, -0.3, 0.1, 0.12, -0.3, 0.14, 0.75],
  [0.6, -0.28, 0.06, 0.04, 0.18, 0.28, 0.04, 0.3, 0.04, 0.1, 0.4, 0, -0.1, 0.12, -0.35, 0, 0.14, -0.3, 0.17, 0.8],
  [0.88, -0.41, 0.12, 0, 1.36, 0.1, 0.05, 0.06, 0.05, 0.03, 0, 0.5, -1.3, 0.5, -0.7, -0.6, 0.5, -0.6, 0.31, 1.3],
  [1, -0.42, 0.12, 0, 1.42, 0.06, 0.05, 0.02, 0.05, 0.03, 0.04, 0.55, -1.25, 0.55, -0.6, -0.5, 0.55, -0.5, 0.33, 1.35],
];

/** Shoulder pad, upper arm, forearm and hand. */
function sleeve(key, s, a, y) {
  const [, elbow, , wrist] = build[key];
  const raise = smooth(0.74, 0.838, y) * (1 - smooth(0.081, 0.144, a));
  const l = smooth(elbow[1] - 0.041, elbow[1] + 0.033, y);
  const w = smooth(wrist - 0.03, wrist + 0.018, y);
  return { Chest: raise, [`Arm${s}`]: (1 - raise) * l, [`Elbow${s}`]: w * (1 - l), [`Grip${s}`]: 1 - w };
}

function torso(key, y) {
  const [, , , , , , , waist, ribs, neck] = build[key];
  const n = smooth(neck - 0.026, neck + 0.03, y);
  const c = smooth(ribs - 0.045, ribs + 0.045, y);
  const w = smooth(waist - 0.045, waist + 0.035, y);
  return { Crown: n, Chest: c * (1 - n), Waist: w * (1 - c), Base: 1 - w };
}

/** How far from the middle the arm begins at the height of the shoulder, its slope, and how far the hand hangs. */
const arms = { ossuary: [0.103, 0.19, 0.088], rider: [0.09, 0.25, 0.062], vajra: [0.111, 0.25, 0.062] };

function flesh(key) {
  const [, , hand, , hip, knee, ankle] = build[key];
  const [gap, slope, drop] = arms[key];
  return (x, y, z) => {
    const s = x < 0 ? -1 : 1;
    const a = Math.abs(x);
    if (a > gap + (0.74 - y) * slope && y > hand[1] - drop && y < 0.89) return sleeve(key, s, a, y);
    if (y > 0.53) return torso(key, y);
    const cloak = smooth(0.023, 0.092, a) * smooth(hip + 0.008, hip - 0.078, y);
    const leg = key === 'rider' && z > 0.068 && a < 0.04 ? 0 : cloak;
    const u = smooth(knee - 0.041, knee + 0.051, y);
    const v = smooth(ankle - 0.021, ankle + 0.037, y);
    return { Base: 1 - leg, [`Thigh${s}`]: u * leg, [`Knee${s}`]: (1 - u) * v * leg, [`Foot${s}`]: (1 - v) * leg };
  };
}

export function humanoid(r) {
  const [shoulder, elbow, hand, , hip, knee, ankle, waist, ribs, neck] = build[r.key];
  const rider = r.key === 'rider';
  const king = r.key === 'ossuary';
  if (king) sweep(r.p);
  r.joint('Waist', 'Base', [0, waist, 0]);
  r.joint('Chest', 'Waist', [0, ribs, 0]);
  r.joint('Crown', 'Chest', [0, neck, 0.02]);
  for (const s of [-1, 1]) {
    for (const [name, parent, v] of [
      ['Arm', 'Chest', shoulder],
      ['Elbow', `Arm${s}`, elbow],
      ['Grip', `Elbow${s}`, hand],
    ]) {
      r.joint(name + s, parent, [s * v[0], v[1], v[2]]);
    }
    r.joint(`Thigh${s}`, 'Base', [0.089 * s, hip, 0]);
    r.joint(`Knee${s}`, `Thigh${s}`, [0.12 * s, knee, 0.024]);
    r.joint(`Foot${s}`, `Knee${s}`, [0.137 * s, ankle, 0]);
  }
  r.bind(flesh(r.key));
  const anim = (clip, t) => (rider ? mount(clip, t) : tower(r, hip, ankle, clip, t));
  for (const [name, dur] of Object.entries({
    Idle: 2.4,
    Walk: rider ? 0.57 : 1.35,
    Attack: 1,
    Die: 1.12,
    Arrive: 1.2,
    Hit: 0.46,
  })) {
    r.clip(name, dur, (t) => anim(name, t), name === 'Attack' ? 96 : 64);
  }
}

/** The sculpt left a few loose flakes lying under the boots. */
function sweep(p) {
  const at = p.getAttribute('POSITION');
  const faces = p.getIndices().getArray();
  const flat = (i) => at.getElement(i, [])[1] < 0.004;
  const kept = [];
  for (let i = 0; i < faces.length; i += 3) {
    const corners = faces.subarray(i, i + 3);
    if (!corners.every(flat)) kept.push(...corners);
  }
  p.getIndices().setArray(Uint32Array.from(kept));
}

/** Trunk and arms of a stride: hips swing with the leg, the shoulders answer, the arms trail them by a little. */
function marching(king, t) {
  const swing = Math.cos(TAU * t);
  const late = Math.cos(TAU * (t - 0.06));
  const side = Math.sin(TAU * (t - 0.05));
  const twice = Math.cos(2 * TAU * (t - 0.31));
  const sway = king ? 0.42 : 0.5;
  return {
    side: -0.02 * side,
    roll: 0.034 * side,
    row: [
      0.012 * twice - 0.022,
      0.005 * twice,
      0.13 * swing,
      0.05,
      0.02,
      -0.12 * swing,
      0.035 - 0.02 * twice,
      -0.16 * late,
      -0.05 * side,
      -0.09 + 0.02 * twice,
      0.13 * late,
      -0.1 - sway * late,
      0.06,
      -0.36 - 0.16 * late,
      -0.1 + sway * late,
      0.06,
      -0.36 + 0.16 * late,
    ],
  };
}

function waiting(t) {
  const lean = Math.sin(TAU * t);
  const air = 0.5 - 0.5 * Math.cos(TAU * t);
  const glance = Math.tanh(2 * Math.sin(TAU * (t - 0.1)));
  const row = [...REST];
  row[0] = -0.006 - 0.004 * (1 - air);
  row[2] = 0.02 * lean;
  row[5] = -0.015 * lean;
  row[6] = -0.032 * air;
  row[7] = 0.02 * lean;
  row[9] = 0.022 * air;
  row[10] = 0.17 * glance;
  row[11] -= 0.03 * air;
  row[12] += 0.03 * air;
  row[14] -= 0.03 * lean;
  row[15] += 0.03 * air;
  return { side: 0.01 * lean, roll: -0.016 * lean, row };
}

function gesture(king, clip, t) {
  if (clip === 'Walk') return marching(king, t);
  if (clip === 'Idle') return waiting(t);
  const rows = { Attack: king ? cleave : fist, Hit: recoil, Arrive: rising, Die: falling }[clip];
  return { side: 0, roll: 0, row: keyed(rows, t) };
}

/** Forward, up and toes down of a foot in a march. */
function boot(s, t) {
  const u = (t + (s > 0 ? 0.5 : 0)) % 1;
  const v = Math.max(0, (u - PLANT) / (1 - PLANT));
  const lift = Math.sin(v * Math.PI) ** 2;
  const roll = 0.62 * crest(0, 0.24, 0.62, v) - 0.3 * crest(0.5, 0.82, 1, v);
  return [STEP * (PLANT / 2 - u + smooth(0, 1, v)), 0.068 * lift + 0.05 * Math.max(0, roll), roll];
}

function tower(rig, hip, ankle, clip, t) {
  const king = rig.key === 'ossuary';
  const { side, roll, row } = gesture(king, clip, t);
  const [up, on, hipTurn, hipLean, waistLean, waistTurn, chestLean, chestTurn, tilt, headLean, headTurn] = row;
  const arms = { 1: row.slice(11, 14), '-1': row.slice(14, 17) };
  const [back = 0, toe = 0] = row.slice(17);
  const pose = new Pose(rig);
  pose.root(turn(hipLean, hipTurn, roll), [0, hip, 0], [side, up, on]);
  pose.set('Waist', turn(waistLean, waistTurn, -roll * 0.6));
  pose.set('Chest', turn(chestLean, chestTurn, tilt - roll * 0.5));
  pose.set('Crown', turn(headLean, headTurn, -tilt * 0.6));
  for (const s of [-1, 1]) {
    const [forward, out, bend] = arms[s];
    pose.set(`Arm${s}`, turn(forward, -s * 0.12, s * out));
    pose.set(`Elbow${s}`, turn(bend, 0, -s * 0.12));
    const [z, y, tip] = clip === 'Walk' ? boot(s, t) : [-back * (1 + 0.1 * s), 0.07 * Math.sin(toe), toe];
    const target = new Vector3(0.137 * s, ankle + y, z);
    limb(pose, [`Thigh${s}`, `Knee${s}`, `Foot${s}`], target, turn(tip, s * 0.05), 1);
  }
  return pose.local;
}
