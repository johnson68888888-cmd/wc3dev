// The skeletons of the fallen emperor's two forms, measured on their art (its unit, +x ahead, +y up, +z to his right).
// Both have the same body and bone names; the first has three pairs of webbed wings, the second five pairs of scythes.
import { Vector3 } from 'three';

const v3 = (p) => new Vector3(...p);
export const SIDES = ['R', 'L'];
/**
 * Wing joints from the root out: elbow, wrist, the leading finger to its tip; then the ends of the two inner fingers.
 */
const WEBBED = [
  {
    lead: [
      [-0.03, 0.225, 0.055],
      [-0.066, 0.29, 0.153],
      [-0.075, 0.43, 0.193],
      [-0.085, 0.387, 0.338],
      [-0.086, 0.339, 0.402],
      [-0.087, 0.226, 0.468],
    ],
    inner: [
      [-0.12, 0.24, 0.335],
      [-0.101, 0.203, 0.223],
    ],
  },
  {
    lead: [
      [-0.02, 0.17, 0.05],
      [-0.052, 0.163, 0.21],
      [-0.052, 0.236, 0.295],
      [-0.063, 0.139, 0.437],
      [-0.062, 0.08, 0.468],
      [-0.062, 0.01, 0.487],
    ],
    inner: [
      [-0.089, -0.024, 0.353],
      [-0.095, 0.058, 0.24],
    ],
  },
  {
    lead: [
      [-0.02, 0.135, 0.045],
      [-0.043, 0.085, 0.132],
      [-0.068, -0.006, 0.3],
      [-0.065, -0.06, 0.35],
      [-0.062, -0.18, 0.422],
      [-0.064, -0.335, 0.413],
    ],
    inner: [
      [-0.106, -0.303, 0.245],
      [-0.104, -0.175, 0.178],
    ],
  },
];
const SCYTHES = [
  [
    [-0.022, 0.2, 0.045],
    [-0.032, 0.254, 0.144],
    [-0.094, 0.393, 0.202],
    [-0.102, 0.466, 0.25],
    [-0.155, 0.375, 0.392],
    [-0.202, 0.226, 0.487],
  ],
  [
    [-0.025, 0.18, 0.045],
    [-0.06, 0.2, 0.12],
    [-0.092, 0.23, 0.192],
    [-0.118, 0.315, 0.295],
    [-0.146, 0.23, 0.41],
    [-0.181, 0.06, 0.483],
  ],
  [
    [-0.026, 0.14, 0.045],
    [-0.055, 0.138, 0.12],
    [-0.074, 0.136, 0.192],
    [-0.097, 0.167, 0.338],
    [-0.113, 0.079, 0.416],
    [-0.135, -0.117, 0.453],
  ],
  [
    [-0.024, 0.11, 0.045],
    [-0.03, 0.079, 0.12],
    [-0.055, 0.055, 0.22],
    [-0.078, 0.039, 0.313],
    [-0.082, -0.048, 0.37],
    [-0.092, -0.317, 0.341],
  ],
  [
    [-0.015, 0.03, 0.035],
    [-0.022, -0.06, 0.12],
    [-0.019, -0.115, 0.268],
    [-0.016, -0.206, 0.277],
    [-0.005, -0.29, 0.24],
    [0.027, -0.433, 0.065],
  ],
].map((lead) => ({ lead, inner: [] }));
/**
 * `back`, `beside`: behind this x, near the back and beside the arms, everything is wing. `ahead`: how far the art
 * stands ahead of the other; `low`: how much lower his shoulders and hands are.
 */
export const FORMS = {
  N01: { id: 'N01', ahead: 0, low: 0, wide: 0, back: -0.015, beside: -0.008, floor: -0.473, wings: WEBBED },
  N02: { id: 'N02', ahead: 0.05, low: 0.024, wide: 0.012, back: -0.006, beside: 0.0, floor: -0.47, wings: SCYTHES },
};
const WING = 'ABCDE';
const INNER = 'MN';
/** Right-hand joints of a form. */
export function jointsOf({ low, wide }) {
  const p = (x, y, z) => v3([x, y - low, z + wide]);
  return {
    hips: v3([0.05, 0.02, 0]),
    waist: v3([0.05, 0.07, 0]),
    chest: v3([0.035, 0.13, 0]),
    head: v3([0.03, 0.245 - low, 0]),
    shoulder: v3([0.034, 0.198 - low * 0.7, 0.104]),
    elbow: v3([0.036, 0.112 - low * 0.8, 0.142 + wide * 0.4]),
    wrist: p(0.066, 0.026, 0.19),
    /** The middle of what the hand closes round, held across the palm. */
    grip: p(0.079, -0.031, 0.189),
    thumb: p(0.078, 0.002, 0.173),
    knuckle: p(0.08, -0.008, 0.207),
    finger: p(0.08, -0.038, 0.203),
    hip: v3([0.055, 0.0, 0.048]),
    knee: v3([0.062, -0.15, 0.05]),
    ankle: v3([0.028, -0.335, 0.036]),
  };
}
const flip = (p) => v3([p.x, p.y, -p.z]);
/** Bone name -> { up: parent, at, along?: where it ends }. Arms, hands and the sword are set from the root. */
export function skeleton(form) {
  const j = jointsOf(form);
  const out = {
    Root: { at: new Vector3() },
    Hips: { up: 'Root', at: j.hips },
    Waist: { up: 'Hips', at: j.waist },
    Chest: { up: 'Waist', at: j.chest },
    Head: { up: 'Chest', at: j.head },
    Blade: { up: 'Root', at: j.grip, along: j.grip.clone().add(v3([0, 0.619, 0])) },
  };
  for (const s of SIDES) {
    const m = s === 'R' ? (p) => p.clone() : flip;
    out[`Upper${s}`] = { up: 'Root', at: m(j.shoulder) };
    out[`Fore${s}`] = { up: 'Root', at: m(j.elbow) };
    out[`Hand${s}`] = { up: 'Root', at: m(j.wrist) };
    out[`Thumb${s}`] = { up: `Hand${s}`, at: m(j.thumb) };
    out[`Claw${s}`] = { up: `Hand${s}`, at: m(j.knuckle) };
    out[`Nail${s}`] = { up: `Claw${s}`, at: m(j.finger) };
    out[`Thigh${s}`] = { up: 'Hips', at: m(j.hip) };
    out[`Shin${s}`] = { up: `Thigh${s}`, at: m(j.knee) };
    out[`Foot${s}`] = { up: `Shin${s}`, at: m(j.ankle) };
    for (const [w, { lead, inner }] of form.wings.entries()) {
      const name = (k) => `W${s}${w}${k}`;
      const p = lead.map((q) => m(v3(q)));
      for (let k = 0; k < 5; k++)
        out[name(WING[k])] = { up: k ? name(WING[k - 1]) : 'Chest', at: p[k], along: p[k + 1] };
      for (const [k, q] of inner.entries()) out[name(INNER[k])] = { up: name('B'), at: p[2], along: m(v3(q)) };
    }
  }
  return out;
}
/** The segments of one wing on his right: [bone letter, from, to]. */
export const segmentsOf = ({ lead, inner }) => [
  ...[...WING].map((k, i) => [k, v3(lead[i]), v3(lead[i + 1])]),
  ...inner.map((q, i) => [INNER[i], v3(lead[2]), v3(q)]),
];
