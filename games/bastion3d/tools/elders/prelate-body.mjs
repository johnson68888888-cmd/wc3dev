// C01, the withered prelate: a loin banner in front and a torn train behind, over the donor's skeleton.
import { ease } from '../duty/pose.mjs';
import { relax, reweigh } from '../duty/rig.mjs';
import { across, folds, hand, strip } from './cloth.mjs';

const LOIN = [1.08, 0.7, 0.4];
const TRAIN = [1.0, 0.66, 0.36];
const SIDE = { R: 0.2, M: 0, L: -0.2 };
const legs = ['R', 'L'].flatMap((s) => [
  [`Thigh${s}`, `Calf${s}`, 0.115],
  [`Calf${s}`, `Foot${s}`, 0.1],
]);

const loin = strip(
  'Loin',
  'Hips',
  [
    [0.17, LOIN[0], 0],
    [0.17, LOIN[1], 0],
    [0.165, LOIN[2], 0],
    [0.16, 0.08, 0],
  ],
  { stiff: 70, drag: 6, most: 42, limbs: legs },
);
const trains = Object.entries(SIDE).map(([s, z]) =>
  strip(
    `Train${s}`,
    'Hips',
    [
      [-0.12, TRAIN[0], z * 0.7],
      [-0.17, TRAIN[1], z],
      [-0.19, TRAIN[2], z * 1.15],
      [-0.21, 0.06, z * 1.3],
    ],
    { stiff: 42, drag: 5.4, sail: 1.2, most: 40, floor: 0.04, limbs: legs },
  ),
);

/** The sun disc the art hung in the air behind his neck is left out: nothing holds it. */
function isDisc(p, [a, b, c]) {
  return [a, b, c].every((v) => p[v * 3] < -0.2 && p[v * 3 + 1] > 1.58 && Math.abs(p[v * 3 + 2]) < 0.3);
}

function skin(body) {
  const b = (n) => body.at.get(n);
  const from = ['Hips', 'ThighR', 'ThighL', 'CalfR', 'CalfL'].map(b);
  reweigh(body, (p, w) => {
    if (p.y > 1.08) return;
    const front = ease(0.11, 0.15, p.x) * ease(0.19, 0.14, Math.abs(p.z)) * ease(1.08, 1.0, p.y);
    if (front > 0) hand(w, from, front, folds(body.at, 'Loin', LOIN, p.y));
    const back = ease(-0.1, -0.145, p.x) * ease(1.0, 0.9, p.y);
    if (back <= 0) return;
    const to = across(p.z, 0.2).flatMap(([s, k]) =>
      folds(body.at, `Train${s}`, TRAIN, p.y).map(([i, x]) => [i, x * k]),
    );
    hand(w, from, back * (1 - 0.45 * ease(0.24, 0.4, Math.abs(p.z))), to);
  });
  const at = body.position;
  relax(body, (v) => (at[v * 3 + 1] < 1.05 && at[v * 3 + 1] > 0.3 && Math.abs(at[v * 3 + 2]) < 0.3 ? 0.8 : 0), 2);
}

export const prelateBody = {
  id: 'C01',
  donor: 'champion',
  triangles: 32000,
  drop: isDisc,
  tool: { id: 'W04', triangles: 4500 },
  bones: [...loin.bones, ...trains.flatMap((t) => t.bones)],
  chains: [loin.chain, ...trains.map((t) => t.chain)],
  skin,
  height: 4.1,
  /** Named points where the skills and the glow start; `staff` gives those on the staff by share of its length. */
  staff: { Focus: 0.82, Edge: 1, Grip: 0.52 },
  tips: { RWrist: 'HandR', LWrist: 'Index1L' },
  marks: {
    Seam0: ['Chest', [0.19, 1.62, 0]],
    Seam1: ['Spine', [0.2, 1.48, 0]],
    Seam2: ['Waist', [0.2, 1.32, 0]],
    Crown: ['Head', [0.06, 2.02, 0]],
    Eye0: ['Head', [0.15, 1.87, 0.035]],
    Eye1: ['Head', [0.15, 1.87, -0.035]],
    Arm0: ['ArmR', [0.06, 1.42, 0.36]],
    Arm1: ['ArmL', [0.06, 1.42, -0.36]],
    Palm: ['Index1L', [0.17, 0.92, -0.53]],
    Hem0: ['TrainR3', [-0.2, 0.3, 0.2]],
    Hem1: ['TrainL3', [-0.2, 0.3, -0.2]],
    Hem2: ['TrainM3', [-0.21, 0.25, 0]],
  },
};
