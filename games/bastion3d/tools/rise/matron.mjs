// 血茧圣母: folded up inside her cocoon. One leg after another pierces the shell from within; they tear it open, take
// hold of the ground in turn and drag the heavy abdomen out. Only then does she raise herself.
import { Quaternion, Vector3 } from 'three';
import { PIERCE, RISE } from '../../src/data/rise.ts';
import { plus, table, wave } from '../duty/keys.mjs';
import { ease, frame } from '../duty/pose.mjs';
import { idlePose, towards } from './actor.mjs';

const FIELD = RISE.F04.field;
/** hip, knee, claw joint; `side` +1 is her left in the delivered art (+Z). */
const LEGS = {
  a1: { bones: ['3_Left_Limb_0', '3_Left_Limb_1', '3_Left_Limb_2'], side: 1 },
  a0: { bones: ['bone_45', '3_Right_Limb_0', '3_Right_Limb_1'], side: -1 },
  b1: { bones: ['1_Left_Limb_0', '1_Left_Limb_1', '1_Left_Limb_2'], side: 1 },
  b0: { bones: ['1_Right_Limb_0', '1_Right_Limb_1', '1_Right_Limb_2'], side: -1 },
  c1: { bones: ['0_Left_Limb_0', '0_Left_Limb_1', '0_Left_Limb_2'], side: 1 },
  c0: { bones: ['0_Right_Limb_0', '0_Right_Limb_1', '0_Right_Limb_2'], side: -1 },
  d1: { bones: ['2_Left_Limb_0', '2_Left_Limb_1', '2_Left_Limb_2'], side: 1 },
  d0: { bones: ['2_Right_Limb_0', '2_Right_Limb_1', '2_Right_Limb_2'], side: -1 },
};
const UP = new Vector3(0, 1, 0);
const ZERO = [0, 0, 0];

/** Where each claw's point is on the resting body: the far end of the vertices its last joint carries. */
function clawTips(body) {
  const tips = {};
  for (const [name, { bones }] of Object.entries(LEGS)) {
    const last = body.at.get(bones[2]);
    const carried = new Set([last, ...body.bones.flatMap((b, i) => (b.parent === last ? [i] : []))]);
    const head = body.bones[last].head;
    const p = new Vector3();
    let far = 0;
    for (let v = 0; v < body.position.length / 3; v++) {
      if (!carried.has(body.joints[v * 4]) || body.weights[v * 4] < 0.8) continue;
      p.fromArray(body.position, v * 3);
      const d = p.distanceTo(head);
      if (d > far) {
        far = d;
        tips[name] = p.clone();
      }
    }
  }
  return tips;
}

/** Two segments to `joint`, the knee high. Each turns as little as it can: a round leg must never spin on itself. */
function bow(p, { bones: [upper, lower, claw], side }, joint, tuck) {
  const hip = p.at(upper).clone();
  const [a0, b0, c0] = [upper, lower, claw].map((n) => p.rest(n));
  const a = a0.distanceTo(b0);
  const b = b0.distanceTo(c0);
  const d = joint.clone().sub(hip);
  const far = Math.min(Math.max(d.length(), Math.abs(a - b) + 0.12), (a + b) * 0.995);
  d.normalize();
  const pole = new Vector3((b0.x - a0.x) * 0.5 * (1 - tuck), 1, side * 0.45 * (1 - tuck));
  const out = pole.addScaledVector(d, -pole.dot(d)).normalize();
  const along = (a * a - b * b + far * far) / (2 * far);
  const knee = hip.clone().addScaledVector(d, along);
  knee.addScaledVector(out, Math.sqrt(Math.max(0, a * a - along * along)));
  const end = hip.addScaledVector(d, far);
  const aim = (bone, from, to, rest) => {
    const q = p.facing(bone).clone();
    const now = rest.clone().applyQuaternion(q).normalize();
    p.face(bone, new Quaternion().setFromUnitVectors(now, to.clone().sub(from).normalize()).multiply(q));
  };
  aim(upper, p.at(upper), knee, b0.clone().sub(a0));
  aim(lower, knee, end, c0.clone().sub(b0));
  return end.distanceTo(joint);
}

function fold(p, name, leg, tips, key) {
  const [x, y, z, lean] = key[name];
  const claw = leg.bones[2];
  const rest = tips[name].clone().sub(p.rest(claw));
  const tip = new Vector3(x, y, z * leg.side);
  // the claw hangs from its joint: `lean` 0 straight down, 90 level and outwards, over 90 pointing up
  const hip = p.at(leg.bones[0]);
  const away = tip.clone().sub(hip).setY(0);
  // never quite over the hip, where outwards would lose its meaning
  away.z += leg.side * 0.9;
  away.normalize();
  const a = (lean * Math.PI) / 180;
  const along = away.clone().multiplyScalar(Math.sin(a)).setY(-Math.cos(a));
  const joint = tip.clone().addScaledVector(along, -rest.length());
  const miss = bow(p, leg, joint, key.tuck[0]);
  // the claw swings in the upright plane of its leg
  const outwards = p.rest(claw).clone().sub(p.rest(leg.bones[0])).setY(0);
  p.face(claw, frame(rest, UP.clone().cross(outwards), along, UP.clone().cross(away)));
  return miss;
}

function pose(p, key, home, tips, blend = 0) {
  p.reset();
  p.q.forEach((q, i) => void q.copy(home.q[i]));
  p.shift[0].copy(home.shift[0]).add(new Vector3(...key.root));
  p.bend('Root', key.tilt);
  p.bend('Spine_0', key.waist);
  p.bend('Spine_1', key.chest);
  p.bend('Head_0', key.neck);
  for (const s of [-1, 1]) {
    const [x, y, r] = key.arms;
    p.bend(`SilkArm${s}`, [x, -y * s, r * s]);
    p.bend(`SilkFore${s}`, [key.fore[0], -key.fore[1] * s, key.fore[2] * s]);
  }
  p.solve();
  towards(p, home, blend);
  if (blend >= 1) return 0;
  let miss = 0;
  const kept = p.q.map((q) => q.clone());
  for (const [name, leg] of Object.entries(LEGS)) {
    const m = fold(p, name, leg, tips, key);
    if (m > miss) miss = m;
  }
  // the last stretch melts into the live stance
  if (blend > 0.6) {
    const k = (blend - 0.6) / 0.4;
    for (const { bones } of Object.values(LEGS)) for (const b of bones) p.q[p.id(b)].slerp(kept[p.id(b)], k);
    p.solve();
  }
  return miss;
}

const packed = {
  /** 1: the knees stay close, inside the shell */
  tuck: [1],
  root: [-FIELD - 0.3, 0.1, 0],
  tilt: [4, 0, 0],
  waist: [6, 0, 0],
  chest: [9, 0, 3],
  neck: [20, 0, 4],
  arms: [30, 38, 0],
  fore: [-40, 50, 0],
  a1: [1.25, 1.2, 0.45, 8],
  a0: [1.25, 1.1, 0.4, 8],
  b1: [0.35, 0.7, 1.2, 5],
  b0: [0.3, 0.8, 1.2, 5],
  c1: [-1.0, 0.8, 0.95, 5],
  c0: [-1.05, 0.7, 0.95, 5],
  d1: [0.2, 3.3, 0.9, 6],
  d0: [0.25, 3.2, 0.9, 6],
};
// pierced: the claws stand out of the shell
const out = {
  a1: [3.35, 3.4, 1.4, 78],
  a0: [3.4, 2.6, 1.25, 70],
  b1: [0.7, 3.0, 3.5, 74],
  b0: [0.5, 3.7, 3.45, 80],
};
const inside = {
  a1: [1.85, 3.2, 0.8, 80],
  a0: [1.9, 2.5, 0.7, 74],
  b1: [0.45, 2.9, 1.85, 76],
  b0: [0.35, 3.5, 1.8, 80],
};
const pierce = (name, t) => [
  [t - 0.75, { [name]: packed[name] }],
  [t - 0.22, { [name]: inside[name] }],
  [t - 0.08, { [name]: inside[name].map((x, i) => x * (i === 0 || i === 2 ? 0.92 : 1)) }],
  [t + 0.07, { [name]: out[name] }],
  [t + 0.3, { [name]: out[name].map((x, i) => (i === 1 ? x - 0.25 : i === 3 ? x - 14 : x)) }],
];
const wake = table(packed, [
  [0, packed],
  [0.5, { chest: [3, 8, 0], root: [-FIELD - 0.25, 0.16, 0.08] }],
  [0.9, { chest: [11, -8, 0], root: [-FIELD - 0.35, 0.08, -0.08] }],
  ...pierce('a1', PIERCE.a1),
  ...pierce('b0', PIERCE.b0),
  ...pierce('a0', PIERCE.a0),
  ...pierce('b1', PIERCE.b1),
  [3.6, { chest: [6, 0, 0], waist: [5, 0, 0], neck: [18, 0, 0] }],
  [5, { chest: [8, 0, 0], waist: [6, 0, 0], neck: [16, 0, 0], root: [-FIELD - 0.3, 0.12, 0] }],
]);
const last = wake(5);
/** Awake behind a blocked door: the claws that are out jab in turn. */
const jab = (name, t) => [
  [t, { [name]: last[name] }],
  [t + 0.3, { [name]: [last[name][0] * 0.86, last[name][1] + 0.35, last[name][2] * 0.86, last[name][3] + 16] }],
  [t + 0.5, { [name]: [last[name][0] * 1.06, last[name][1] - 0.2, last[name][2] * 1.06, last[name][3] - 8] }],
];
const hold = table(last, [[0, last], ...jab('a1', 0.1), ...jab('b1', 0.8), ...jab('a0', 1.5), ...jab('b0', 2.1)], 3);
/** The claws hook the edges and tear them apart, then find the ground one after another. */
const tear = [
  [0, last],
  // the claws hook the edges and tear them apart
  [0.14, { a1: [2.5, 3.3, 0.5, 60], a0: [2.5, 2.9, 0.45, 60], chest: [22, 0, 0], root: [-FIELD - 0.35, 0.02, 0] }],
  [0.4, { a1: [2.7, 3.2, 2.7, 70], a0: [2.7, 2.8, 2.6, 66], b1: [0.9, 3.2, 3.7, 78], b0: [0.8, 3.6, 3.6, 80] }],
  [0.4, { tuck: [1] }],
  [1.2, { tuck: [0] }],
  [0.4, { chest: [0, 0, 0], waist: [4, 0, 0], neck: [4, 0, 0], arms: [30, 38, 0], fore: packed.fore }],
  // four claws find the ground, one after another
  [0.62, { a1: [4.0, 0, 1.9, 24], root: [-FIELD - 0.2, 0.2, 0.05] }],
  [0.8, { a0: [4.1, 0, 1.9, 24], b1: [1.6, 3.0, 3.9, 60] }],
  [0.98, { b1: [2.0, 0, 3.5, 24], b0: [1.6, 2.8, 3.8, 60], tilt: [10, 0, 0], root: [-FIELD + 0.15, 0.35, 0.1] }],
  [1.14, { b0: [2.0, 0, 3.5, 24], root: [-FIELD + 0.3, 0.3, -0.05] }],
];

/** The abdomen settles; she unfolds, arms wide, and shrieks. */
const unfold = (to) => [
  [2.35, { root: [-0.15, -0.12, 0], tilt: [4, 0, 0] }],
  [2.2, { d1: to('d1', -0.2, -0.5, 0.2, 0).d1, d0: to('d0', -0.2, -0.5, 0.2, 0).d0 }],
  [
    2.62,
    {
      waist: [-10, 0, 0],
      chest: [-16, 0, 0],
      neck: [-20, 0, 0],
      arms: [-34, -34, 0],
      fore: [-10, -12, 0],
      root: [-0.05, 0.1, 0],
    },
  ],
  [2.62, { d1: to('d1', 0.2, 0.7, 0.5, 26).d1, d0: to('d0', 0.2, 0.7, 0.5, 26).d0, tilt: [-3, 0, 0] }],
  [3.05, { waist: [-9, 0, 0], chest: [-14, 3, 0], neck: [-18, -4, 0], arms: [-30, -38, 0], fore: [-12, -16, 0] }],
  [
    3.5,
    {
      root: ZERO,
      tilt: ZERO,
      waist: ZERO,
      chest: ZERO,
      neck: ZERO,
      arms: ZERO,
      fore: ZERO,
      ...to('d1'),
      ...to('d0'),
    },
  ],
];

/** The way out ends in the stance her own rig starts from. */
function leaving(home, tips) {
  const end = {};
  for (const [name, leg] of Object.entries(LEGS)) {
    const claw = leg.bones[2];
    const tip = home.carry(claw, tips[name]);
    const d = tip.clone().sub(home.at(claw)).normalize();
    end[name] = [tip.x, tip.y, tip.z * leg.side, (Math.acos(Math.min(1, -d.y)) * 180) / Math.PI];
  }
  const to = (name, dx = 0, y = 0, dz = 0, lean = 0) => ({
    [name]: [end[name][0] + dx, end[name][1] + y, end[name][2] + dz, end[name][3] + lean],
  });
  const step = (name, t, from, high = 0.9) => [
    [t - 0.26, from],
    [t - 0.1, to(name, -0.5, high, 0.1, 12)],
    [t, to(name)],
  ];
  return table(last, [
    ...tear,
    // they brace, and the abdomen comes over the rim of the shell
    [1.5, { root: [-2.7, 0.75, -0.05], tilt: [-9, 0, 0], waist: [16, 0, 0], chest: [10, 0, 0], neck: [6, 0, 0] }],
    [1.3, { c1: packed.c1, c0: packed.c0, d1: packed.d1, d0: packed.d0 }],
    [1.55, { c1: [0.1, 2.4, 2.2, 50], d1: [-1.6, 5.4, 1.7, 40] }],
    [1.62, { d0: [-1.5, 5.4, 1.7, 40], c0: [-0.4, 1.4, 1.4, 30] }],
    [1.8, { c1: [0.9, 0, 3.0, 24], c0: [0.2, 2.4, 2.2, 50], root: [-1.7, 0.55, 0.05], tilt: [2, 0, 0] }],
    [1.98, { c0: [0.9, 0, 3.0, 24] }],
    [1.62, { a1: [4.0, 0, 1.9, 24] }],
    [1.74, { a1: [4.8, 0.9, 1.9, 34] }],
    [1.88, to('a1')],
    ...step('a0', 2.12, { a0: [4.1, 0, 1.9, 24] }),
    [
      2.2,
      {
        root: [-0.6, 0.1, 0],
        tilt: [6, 0, 0],
        waist: [14, 0, 0],
        chest: [14, 0, 0],
        neck: [10, 0, 0],
        arms: [16, 20, 0],
      },
    ],
    ...step('b1', 2.32, { b1: [2.0, 0, 3.5, 24] }),
    ...step('b0', 2.48, { b0: [2.0, 0, 3.5, 24] }),
    ...step('c1', 2.64, { c1: [0.9, 0, 3.0, 24] }),
    ...step('c0', 2.8, { c0: [0.9, 0, 3.0, 24] }),
    ...unfold(to),
  ]);
}

export const matron = {
  id: 'F04',
  height: 6,
  clips(body) {
    const home = idlePose(body, FIELD);
    const tips = clawTips(body);
    const exit = leaving(home, tips);
    const beat = (t, k) => ({
      chest: [-3 * k * wave(t, 2), 0, 0],
      root: [0, 0.05 * k * wave(t, 2), 0],
      neck: [2 * k * wave(t, 2, -0.1), 0, 0],
    });
    const settle = (t) => ease(2.9, 3.7, t);
    return [
      { name: 'Sleep', seconds: 4, loop: true, pose: (p, t) => pose(p, plus(packed, beat(t, 1)), home, tips) },
      { name: 'Wake', seconds: 5, pose: (p, t) => pose(p, plus(wake(t), beat(t, 1 - ease(0, 0.6, t))), home, tips) },
      { name: 'Hold', seconds: 3, loop: true, pose: (p, t) => pose(p, hold(t), home, tips) },
      { name: 'Exit', seconds: 3.8, blend: settle, pose: (p, t) => pose(p, exit(t), home, tips, settle(t)) },
    ];
  },
};
