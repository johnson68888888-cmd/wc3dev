// The skeletons of the pale widow's two forms, measured on their art moved so that her waist stands over the origin
// (its unit, +x ahead, +y up, +z to her right): body, arms, a skirt of eight strips, and the second form's wings.
import { Vector3 } from 'three';

const v3 = (p) => new Vector3(...p);
export const SIDES = ['R', 'L'];
export const STRIPS = 8;
/** `ahead`, `aside`: where the art's own middle stands. `skirt`: rings of joints: height, middle, half width along x
 *  and z. `palm`: how the art's hand lies: which way the fingers point. */
export const WIDOWS = {
  V12: {
    id: 'V12',
    ahead: 0.1,
    aside: 0.008,
    floor: -0.378,
    arm: {
      shoulder: [-0.02, 0.215, 0.055],
      elbow: [-0.017, 0.115, 0.078],
      wrist: [0.03, 0.026, 0.12],
      knuckle: [0.034, -0.006, 0.128],
      nail: [0.034, -0.02, 0.124],
      grip: [0.034, -0.012, 0.112],
      fingers: [0.06, -1, 0.02],
    },
    skirt: [
      [0.05, -0.02, 0.04, 0.06],
      [-0.1, -0.065, 0.125, 0.2],
      [-0.26, -0.07, 0.17, 0.27],
    ],
    held: 0.42,
  },
  V13: {
    id: 'V13',
    ahead: 0.062,
    aside: 0,
    floor: -0.421,
    arm: {
      shoulder: [-0.03, 0.215, 0.062],
      elbow: [-0.028, 0.12, 0.089],
      wrist: [0, 0.055, 0.142],
      knuckle: [0.01, 0.018, 0.168],
      nail: [0.012, 0.004, 0.18],
      grip: [0.01, 0.006, 0.158],
      fingers: [0.12, -0.85, 0.52],
    },
    skirt: [
      [0.05, -0.012, 0.035, 0.06],
      [-0.1, -0.035, 0.075, 0.13],
      [-0.26, -0.04, 0.1, 0.2],
    ],
    held: -0.06,
  },
};
/** Joints of her right wing: elbow, wrist and the longest finger to its claw; the second finger; the third. */
const WING = {
  A: [
    [-0.1, 0.225, 0.045],
    [-0.115, 0.225, 0.16],
  ],
  B: [
    [-0.115, 0.225, 0.16],
    [-0.107, 0.39, 0.195],
  ],
  C: [
    [-0.107, 0.39, 0.195],
    [-0.122, 0.33, 0.32],
  ],
  D: [
    [-0.122, 0.33, 0.32],
    [-0.145, 0.2, 0.45],
  ],
  E: [
    [-0.145, 0.2, 0.45],
    [-0.163, -0.045, 0.488],
  ],
  M: [
    [-0.107, 0.39, 0.195],
    [-0.165, 0.17, 0.335],
  ],
  N: [
    [-0.165, 0.17, 0.335],
    [-0.198, -0.24, 0.358],
  ],
  P: [
    [-0.107, 0.39, 0.195],
    [-0.178, 0.03, 0.243],
  ],
};
const UP = { A: 'Chest', B: 'A', C: 'B', D: 'C', E: 'D', M: 'B', N: 'M', P: 'B' };
export const wingLines = Object.entries(WING).map(([k, [a, b]]) => [k, v3(a), v3(b)]);
/** Which way strip `k` of the skirt hangs from the middle: 0 ahead, 2 to her right. */
export const stripWay = (k) => {
  const a = (k * 2 * Math.PI) / STRIPS;
  return v3([Math.cos(a), 0, Math.sin(a)]);
};
export const trunkOf = {
  hips: v3([0, 0.06, 0]),
  waist: v3([0, 0.11, 0]),
  chest: v3([-0.005, 0.15, 0]),
  head: v3([-0.008, 0.268, 0]),
};
/** Bone name -> { up: parent, at, along?: where it ends }. Arms, skirt and what she holds are set from the root. */
export function skeleton({ id, arm, skirt, held }) {
  const { hips, waist, chest, head } = trunkOf;
  const grip = v3(arm.grip);
  const out = {
    Root: { at: new Vector3() },
    Hips: { up: 'Root', at: hips },
    Waist: { up: 'Hips', at: waist },
    Chest: { up: 'Waist', at: chest },
    Head: { up: 'Chest', at: head },
    Held: { up: 'Root', at: grip, along: grip.clone().add(v3([0, held, 0])) },
  };
  for (let k = 0; k < STRIPS; k++)
    for (const [i, [y, mid, rx, rz]] of skirt.entries()) {
      const way = stripWay(k);
      out[`S${k}${i}`] = { up: i ? `S${k}${i - 1}` : 'Root', at: v3([mid + way.x * rx, y, way.z * rz]) };
    }
  for (const s of SIDES) limbs(out, s, arm, id);
  if (id === 'V13') out.Hair = { up: 'Head', at: v3([-0.07, 0.265, 0]) };
  return out;
}
function limbs(out, s, arm, id) {
  const m = s === 'R' ? 1 : -1;
  const p = (q) => v3([q[0], q[1], q[2] * m]);
  out[`Upper${s}`] = { up: 'Root', at: p(arm.shoulder) };
  out[`Fore${s}`] = { up: 'Root', at: p(arm.elbow) };
  out[`Hand${s}`] = { up: 'Root', at: p(arm.wrist) };
  out[`Cuff${s}`] = { up: 'Root', at: p(arm.elbow).lerp(p(arm.wrist), 0.6) };
  out[`Claw${s}`] = { up: `Hand${s}`, at: p(arm.knuckle) };
  out[`Nail${s}`] = { up: `Claw${s}`, at: p(arm.nail) };
  if (id === 'V13')
    for (const [k, [a, b]] of Object.entries(WING))
      out[`W${s}${k}`] = { up: k === 'A' ? 'Chest' : `W${s}${UP[k]}`, at: p(a), along: p(b) };
}
