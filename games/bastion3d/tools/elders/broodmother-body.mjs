// C02, the brood mother: two scythe limbs of three joints on her back, a cape in strips and rags under the limbs.
import { Line3, Quaternion, Vector3 } from 'three';
import { act } from '../duty/biped.mjs';
import { ease } from '../duty/pose.mjs';
import { relax, reweigh } from '../duty/rig.mjs';
import { across, folds, hand, strip } from './cloth.mjs';

const SIDES = [
  ['R', 1],
  ['L', -1],
];
/** Root, elbow, wrist and tip of a limb; two struts run side by side as far as the wrist. */
const ROOT = [0.0, 1.62, 0.09];
const ELBOW = [-0.1, 2.03, 0.36];
const WRIST = [-0.35, 1.7, 0.62];
const TIP = [-0.26, 1.24, 0.54];
const STRUTS = [
  [[0.02, 1.68, 0.08], [-0.05, 2.14, 0.29], 1],
  [[0.0, 1.58, 0.08], [-0.13, 1.93, 0.42], 1],
  [[-0.05, 2.14, 0.29], [-0.2, 2.06, 0.5], 2],
  [[-0.2, 2.06, 0.5], WRIST, 2],
  [[-0.13, 1.93, 0.42], WRIST, 2],
  [WRIST, TIP, 3],
  [[-0.28, 1.68, 0.57], [-0.235, 1.44, 0.53], 3],
].map(([a, b, bone]) => ({ line: new Line3(new Vector3(...a), new Vector3(...b)), bone }));
const CAPE = [1.52, 1.12, 0.74];
const RAG = [1.86, 1.52];
const legs = SIDES.flatMap(([s]) => [
  [`Thigh${s}`, `Calf${s}`, 0.12],
  [`Calf${s}`, `Foot${s}`, 0.09],
]);
const out = ([x, y, z], m) => [x, y, z * m];

const capes = Object.entries({ R: 0.16, M: 0, L: -0.16 }).map(([s, z]) =>
  strip(
    `Cape${s}`,
    'Chest',
    [
      [0.02, CAPE[0], z],
      [-0.04, CAPE[1], z * 1.2],
      [-0.06, CAPE[2], z * 1.35],
      [-0.03, 0.3, z * 1.2],
    ],
    { stiff: 60, drag: 7, sail: 1, most: 30, floor: 0.04, limbs: [...legs, ['Hips', 'Chest', 0.13]] },
  ),
);
const rags = SIDES.map(([s, m]) =>
  strip(
    `Rag${s}`,
    `Limb${s}1`,
    [out([-0.15, RAG[0], 0.41], m), out([-0.18, RAG[1], 0.41], m), out([-0.2, 1.1, 0.38], m)],
    {
      stiff: 24,
      drag: 6,
      sail: 1,
      most: 55,
    },
  ),
);

const near = new Vector3();
/** The limb bone at `p` and how surely it is part of it. */
function strut(p) {
  const q = new Vector3(p.x, p.y, Math.abs(p.z));
  // nothing else hangs this far out
  if (q.z > 0.49 && q.x < -0.1 && q.y < 1.71) return { d: 0, bone: 3, u: 1 };
  let best = { d: 1, bone: 0, u: 0 };
  for (const { line, bone } of STRUTS) {
    line.closestPointToPoint(q, true, near);
    const d = near.distanceTo(q);
    if (d < best.d) best = { d, bone, u: line.closestPointToPointParameter(q, true) };
  }
  return best;
}
function skin(body) {
  const b = (n) => body.at.get(n);
  const all = [...body.at.values()];
  const trunk = ['Chest', 'Spine', 'Waist', 'Hips', 'ClavR', 'ClavL', 'ThighR', 'ThighL', 'CalfR', 'CalfL'].map(b);
  reweigh(body, (p, w) => {
    const s = p.z > 0 ? 'R' : 'L';
    const { d, bone, u } = strut(p);
    const root = bone === 1 ? ease(0.06, 0.3, u) : 1;
    const limb = ease(0.1, 0.075, d) * root * ease(0.12, 0.04, p.x);
    if (limb > 0) {
      hand(w, all, limb, [[b(`Limb${s}${bone}`), 1]]);
      if (limb > 0.98) return;
    }
    const behind = ease(0.05, -0.02, p.x) * ease(1.62, 1.5, p.y);
    const rag =
      (1 - limb) *
      ease(0.27, 0.36, Math.abs(p.z)) *
      ease(-0.05, -0.1, p.x) *
      ease(1.95, 1.85, p.y) *
      ease(1.02, 1.12, p.y);
    if (rag > 0) hand(w, trunk.concat(b(`Limb${s}1`), b(`Limb${s}2`)), rag, folds(body.at, `Rag${s}`, RAG, p.y));
    if (behind <= 0) return;
    const to = across(p.z, 0.18).flatMap(([k, x]) => folds(body.at, `Cape${k}`, CAPE, p.y).map(([i, y]) => [i, y * x]));
    hand(w, trunk, behind * (1 - limb), to);
  });
  const at = body.position;
  relax(body, (v) => (at[v * 3] < 0.02 && strut(new Vector3().fromArray(at, v * 3)).d > 0.09 ? 0.8 : 0), 3);
}

const way = (a, b, m) => new Vector3(b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * m).normalize();
/** Points the two outer joints of each limb along `reach` and `blade`: ahead, up, out, in the chest's axes. */
function limbs(pose, key) {
  for (const [s, m] of SIDES) {
    pose.bend(`Limb${s}1`, key[`root${s}`]?.map((x, i) => (i ? x * m : x)) ?? [0, 0, 0]);
    pose.solve();
    const chest = pose.facing('Chest').clone();
    for (const [bone, rest, name] of [
      [`Limb${s}2`, way(ELBOW, WRIST, m), 'reach'],
      [`Limb${s}3`, way(WRIST, TIP, m), 'blade'],
    ]) {
      const to = key[name + s];
      if (!to) continue;
      const q = new Quaternion().setFromUnitVectors(rest, new Vector3(to[0], to[1], to[2] * m).normalize());
      pose.face(bone, chest.clone().multiply(q));
    }
  }
}
export const LIMB_REST = {
  reachR: [-0.26, -0.33, 0.26],
  reachL: [-0.26, -0.33, 0.26],
  bladeR: [0.09, -0.46, -0.08],
  bladeL: [0.09, -0.46, -0.08],
  rootR: [0, 0, 0],
  rootL: [0, 0, 0],
};

export const broodmotherBody = {
  id: 'C02',
  donor: 'camp-leader',
  triangles: 34000,
  bones: [
    ...SIDES.flatMap(([s, m]) => [
      [`Limb${s}1`, 'Chest', out(ROOT, m)],
      [`Limb${s}2`, `Limb${s}1`, out(ELBOW, m)],
      [`Limb${s}3`, `Limb${s}2`, out(WRIST, m)],
    ]),
    ...capes.flatMap((c) => c.bones),
    ...rags.flatMap((c) => c.bones),
  ],
  chains: [...capes, ...rags].map((c) => c.chain),
  skin,
  act: (pose, key) => {
    const miss = act(pose, key);
    limbs(pose, key);
    return miss;
  },
  limbs,
  height: 3.5,
  tips: {
    Focus: ['LimbR3', TIP],
    Second: ['LimbL3', out(TIP, -1)],
    Elbow0: ['LimbR3', WRIST],
    Elbow1: ['LimbL3', out(WRIST, -1)],
    RWrist: 'Index1R',
    LWrist: 'Index1L',
  },
  marks: {
    Dome: ['Head', [0.31, 1.94, 0]],
    Sigil0: ['Waist', [0.37, 1.4, 0]],
    Sigil1: ['Hips', [0.37, 1.24, 0]],
    Tip0: ['LimbR3', TIP],
    Tip1: ['LimbL3', out(TIP, -1)],
    Wrist0: ['LimbR3', WRIST],
    Wrist1: ['LimbL3', out(WRIST, -1)],
    Palm0: ['Index1R', [0.25, 1.05, 0.49]],
    Palm1: ['Index1L', [0.25, 1.05, -0.49]],
    Rag0: ['RagR2', [-0.19, 1.25, 0.4]],
    Rag1: ['RagL2', [-0.19, 1.25, -0.4]],
  },
};
