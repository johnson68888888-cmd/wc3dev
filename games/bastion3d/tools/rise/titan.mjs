// The two walking bosses: one table of plain numbers for the whole body. Lengths in metres, angles in degrees.
// Hands: `handR` is ahead, up and out from the shoulder, carried by the chest; `pinR` is a place in the world, and
// `holdR` says how firmly the hand stays there. Feet are places on the ground under the ankle: ahead, up, out, toes up,
// toes out.
import { Quaternion, Vector3 } from 'three';
import { turn } from '../duty/pose.mjs';

const REST = {
  hip: [0, 2, 0],
  hips: [0, 0, 0],
  waist: [0, 0, 0],
  chest: [0, 0, 0],
  head: [0, 0, 0],
  mantle: [0, 0, 0],
  handR: [0.4, -1.5, 0.6],
  handL: [0.4, -1.5, 0.6],
  pinR: [0, 0, 0],
  pinL: [0, 0, 0],
  holdR: [0],
  holdL: [0],
  poleR: [-0.8, -0.3, 0.7],
  poleL: [-0.8, -0.3, 0.7],
  wristR: [0, 0, 0],
  wristL: [0, 0, 0],
  haft: [0, 1, 0],
  footR: [0, 0, 1, 0, 0],
  footL: [0, 0, 1, 0, 0],
  /** height of the knees' pull: below zero he kneels */
  knee: [0.25],
  /** 1: the hands stay inside the cage */
  cell: [0],
};
const SIDES = [
  ['R', 1],
  ['L', -1],
];
/** Lowest a wrist comes, and the inside of the cage. */
const PALM = { R: 1.1, L: 0.62 };
const CELL = [new Vector3(-2.5, 0, -1.95), new Vector3(2.2, 9, 1.95)];
const out = (v, m) => new Vector3(v[0], v[1], v[2] * m);

function arm(pose, k, s, m) {
  const chest = pose.facing('Spine02');
  const free = out(k[`hand${s}`], m)
    .applyQuaternion(chest)
    .add(pose.at(`${s}_Upperarm`));
  const target = free.lerp(out(k[`pin${s}`], m), k[`hold${s}`][0]);
  target.y = Math.max(target.y, PALM[s]);
  target.lerp(target.clone().clamp(CELL[0], CELL[1]), k.cell[0]);
  const pole = out(k[`pole${s}`], m).applyQuaternion(chest);
  const miss = pose.reach([`${s}_Upperarm`, `${s}_Forearm`, `${s}_Hand`], target, pole, new Vector3(-0.35, 0, m));
  pose.bend(`${s}_Hand`, [k[`wrist${s}`][0], k[`wrist${s}`][1] * m, k[`wrist${s}`][2] * m]);
  return miss;
}

function leg(pose, k, s, m) {
  const [x, y, z, toes, splay] = k[`foot${s}`];
  const face = turn([-toes, -splay * m, 0]);
  const ankle = pose.rest(`${s}_Foot`).y;
  // the ball of the foot stays down while the heel lifts
  const heel = new Vector3(-0.42, ankle, 0);
  const ball = heel.applyQuaternion(face);
  const target = new Vector3(x + (toes < 0 ? 0.42 + ball.x : 0), y + (toes < 0 ? ball.y : ankle), z * m);
  const pole = new Vector3(1, k.knee[0], 0.3 * m);
  const miss = pose.reach([`${s}_Thigh`, `${s}_Calf`, `${s}_Foot`], target, pole, new Vector3(1, 0, 0.35 * m));
  pose.face(`${s}_Foot`, face);
  return miss;
}

export function titan(pose, key, idle, blend = 0) {
  const k = { ...REST, ...key };
  pose.reset();
  pose.shift[0].fromArray(k.hip).sub(pose.bones[0].head);
  pose.bend('Hip', k.hips);
  pose.bend('Waist', k.waist);
  const half = k.chest.map((x) => x / 2);
  pose.bend('Spine01', half);
  pose.bend('Spine02', half);
  pose.bend('Head', k.head);
  pose.bend('Mantle', k.mantle);
  pose.solve();
  let miss = 0;
  for (const [s, m] of SIDES) miss = Math.max(miss, arm(pose, k, s, m));
  pose.solve();
  if (pose.index.has('MaceGrip')) {
    const lie = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...k.haft).normalize());
    pose.face('MaceGrip', lie);
  }
  if (blend > 0) {
    pose.q.forEach((q, i) => void q.slerp(idle.q[i], blend));
    pose.shift[0].lerp(idle.shift[0], blend);
    pose.solve();
  }
  if (blend < 1) for (const [s, m] of SIDES) miss = Math.max(miss, leg(pose, k, s, m));
  return miss;
}
