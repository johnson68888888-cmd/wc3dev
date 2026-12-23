// The bone emperor's skeleton, measured on the art (its unit, +x ahead, +y up, +z to his right), and which bone each
// vertex follows. The art is one still mesh: hands and bones move rigidly, only the robe bends.
import { Matrix4, Quaternion, Vector3 } from 'three';

const { hypot, max, min, atan2, floor, PI, abs } = Math;
const v3 = (p) => new Vector3(...p);
const smooth = (a, b, x) => {
  const u = min(1, max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** The right arm: shoulder, elbow, middle of the forearm, wrist inside the cuff. */
export const ARM = [
  [-0.05, 0.283, 0.096],
  [-0.042, 0.196, 0.152],
  [-0.014, 0.115, 0.208],
  [0.0385, 0.025, 0.273],
].map(v3);
/** Joints of the right hand's fingers, thumb first, from the root in the palm to the tip of the claw. */
export const FINGERS = [
  [
    [0.075, -0.032, 0.257],
    [0.125, -0.092, 0.222],
    [0.143, -0.15, 0.203],
    [0.147, -0.191, 0.205],
    [0.142, -0.238, 0.216],
  ],
  [
    [0.162, -0.093, 0.302],
    [0.182, -0.182, 0.289],
    [0.173, -0.259, 0.26],
    [0.161, -0.296, 0.233],
    [0.14, -0.33, 0.21],
  ],
  [
    [0.136, -0.093, 0.34],
    [0.157, -0.192, 0.35],
    [0.15, -0.287, 0.332],
    [0.132, -0.34, 0.311],
    [0.091, -0.385, 0.28],
  ],
  [
    [0.105, -0.089, 0.372],
    [0.118, -0.18, 0.396],
    [0.107, -0.264, 0.394],
    [0.094, -0.311, 0.375],
    [0.057, -0.346, 0.355],
  ],
  [
    [0.065, -0.084, 0.395],
    [0.083, -0.162, 0.437],
    [0.068, -0.235, 0.445],
    [0.056, -0.275, 0.437],
    [0.023, -0.312, 0.424],
  ],
].map((f) => f.map(v3));
const PALM = [
  [
    [0.045, 0.005, 0.28],
    [0.075, -0.032, 0.257],
  ],
  ...[0.16, 0.135, 0.103, 0.065].map((x, i) => [
    [0.05, 0, 0.275 + i * 0.004],
    [x, -0.088, 0.302 + i * 0.032],
  ]),
].map((s) => s.map(v3));
/** The inner pair of arches, which grow out of the collar behind his crown. */
const ARCH = [
  [-0.095, 0.42, 0.045],
  [-0.06, 0.442, 0.07],
  [-0.01, 0.42, 0.1],
  [0.003, 0.36, 0.123],
  [-0.005, 0.3, 0.131],
  [-0.02, 0.255, 0.132],
].map(v3);
const WAIST = v3([-0.045, 0.15, 0]);
const CHEST = v3([-0.05, 0.235, 0]);
const HEAD = v3([-0.04, 0.35, 0]);
const HORN = v3([-0.105, 0.3, 0.035]);
/** Around him in eight, down in four. */
export const [COLUMNS, ROWS] = [8, 4];
const HEMS = [0.13, -0.03, -0.18, -0.32, -0.49];
export const hemAt = (c, r) => {
  const a = (c / COLUMNS) * 2 * PI;
  const wide = 0.07 + 0.09 * smooth(0.13, -0.12, HEMS[r]) - 0.09 * smooth(-0.15, -0.49, HEMS[r]);
  return v3([-0.045 + Math.cos(a) * wide * 0.5, HEMS[r], Math.sin(a) * wide]);
};
const flip = (p) => v3([p.x, p.y, -p.z]);
export const SIDES = ['R', 'L'];
function limbs(out, s) {
  const m = s === 'R' ? (p) => p.clone() : flip;
  out[`Horn${s}`] = { up: 'Chest', at: m(HORN) };
  out[`Arch${s}`] = { up: 'Chest', at: m(ARCH[0]) };
  for (const [k, name] of ['Upper', 'Fore', 'Reach'].entries())
    out[name + s] = { up: 'Root', at: m(ARM[k]), along: m(ARM[k + 1]) };
  out[`Cuff${s}`] = { up: 'Root', at: m(ARM[3]) };
  out[`Hand${s}`] = { up: 'Root', at: m(ARM[3]) };
  for (const [f, joints] of FINGERS.entries())
    for (let k = 0; k < 4; k++)
      out[`F${s}${f}${k}`] = { up: k ? `F${s}${f}${k - 1}` : `Hand${s}`, at: m(joints[k]), along: m(joints[k + 1]) };
}
/** Bone name -> { up: parent, at, along?: where it points }. Arms and hands hang from the root: they are set by where
 *  the hands are, not by where the shoulders carry them. */
export function skeleton() {
  const out = {
    Root: { at: new Vector3() },
    Waist: { up: 'Root', at: WAIST },
    Chest: { up: 'Waist', at: CHEST },
    Head: { up: 'Chest', at: HEAD },
  };
  for (const s of SIDES) limbs(out, s);
  for (let c = 0; c < COLUMNS; c++)
    for (let r = 0; r < ROWS; r++) out[`Robe${c}${r}`] = { up: r ? `Robe${c}${r - 1}` : 'Waist', at: hemAt(c, r) };
  return out;
}
/** Rest of a bone: where it is, and its y along the bone if it has a direction (so that it can be drawn out). */
export function restOf({ at, along }) {
  const q = new Quaternion();
  if (along) q.setFromUnitVectors(new Vector3(0, 1, 0), along.clone().sub(at).normalize());
  return new Matrix4().compose(at, q, new Vector3(1, 1, 1));
}
const nearest = (p, a, b) => {
  const d = b.clone().sub(a);
  const u = min(1, max(0, p.clone().sub(a).dot(d) / d.lengthSq()));
  return [p.distanceTo(d.multiplyScalar(u).add(a)), u];
};
/** Where the robe ends and the arm begins, by height. */
const EDGE = [
  [0.28, 0.1],
  [0.22, 0.1],
  [0.1, 0.123],
  [0, 0.16],
  [-0.1, 0.181],
  [-0.17, 0.172],
  [-0.3, 0.165],
  [-0.6, 0.165],
];
function edgeAt(y) {
  const i = EDGE.findIndex(([h]) => y >= h);
  if (i <= 0) return i ? 0.165 : 0.1;
  const [[h0, e0], [h1, e1]] = [EDGE[i - 1], EDGE[i]];
  return e0 + ((e1 - e0) * (h0 - y)) / (h0 - h1);
}
function fingerWeights(p, s, offer) {
  for (const [f, joints] of FINGERS.entries())
    for (let k = 0; k < 4; k++) {
      const [d] = nearest(p, joints[k], joints[k + 1]);
      const axis = joints[k + 1].clone().sub(joints[k]).normalize();
      const past = p.clone().sub(joints[k]).dot(axis);
      const before = k ? `F${s}${f}${k - 1}` : `Hand${s}`;
      offer(d, `F${s}${f}${k}`, smooth(-0.004, 0.003, past), before);
    }
}
function armWeights(p, s, offer) {
  for (const [k, name] of ['Upper', 'Fore', 'Reach'].entries()) {
    const [d] = nearest(p, ARM[k], ARM[k + 1]);
    const axis = ARM[k + 1].clone().sub(ARM[k]).normalize();
    const past = p.clone().sub(ARM[k]).dot(axis);
    offer(d / 1.2, name + s, k ? smooth(-0.01, 0.01, past) : 1, k ? ['Upper', 'Fore'][k - 1] + s : '');
  }
}
function handWeights(p, s) {
  let best = [9, `Hand${s}`, 1, ''];
  const offer = (d, name, share = 1, other = '') => {
    if (d < best[0]) best = [d, name, share, other];
  };
  for (const [a, b] of PALM) offer(nearest(p, a, b)[0] / 1.45, `Hand${s}`);
  const [cuff] = nearest(p, v3([0.022, 0.053, 0.255]), v3([0.045, 0.012, 0.281]));
  const axis = ARM[3].clone().sub(ARM[2]).normalize();
  const along = p.clone().sub(ARM[3]).dot(axis);
  if (cuff < 0.055 && along > -0.024 && along < 0.026) offer(0.001, `Cuff${s}`);
  fingerWeights(p, s, offer);
  armWeights(p, s, offer);
  const [, name, share, other] = best;
  return other && share < 1 ? { [name]: share, [other]: 1 - share } : { [name]: 1 };
}
function robeWeights(p) {
  const out = {};
  const hang = smooth(0.19, 0.1, p.y);
  if (hang < 1) out.Chest = 1 - hang;
  const a = (atan2(p.z, (p.x + 0.045) * 2) / (2 * PI) + 1) * COLUMNS;
  const [c, u] = [floor(a), a - floor(a)];
  let r = 0;
  while (r < ROWS - 1 && p.y < (HEMS[r] + HEMS[r + 1]) / 2 - (HEMS[r] - HEMS[r + 1]) / 2) r++;
  const own = smooth(HEMS[r] + 0.03, HEMS[r] - 0.08, p.y);
  for (const [k, w] of [
    [c, 1 - u],
    [c + 1, u],
  ]) {
    const name = (j) => `Robe${k % COLUMNS}${j}`;
    out[name(r)] = (out[name(r)] ?? 0) + hang * w * (r ? own : 1);
    if (r && own < 1) out[name(r - 1)] = (out[name(r - 1)] ?? 0) + hang * w * (1 - own);
  }
  return out;
}
function onArch(p) {
  if (p.y <= 0.245 || p.y >= 0.47 || p.z <= 0.052) return false;
  let d = 9;
  for (let i = 1; i < ARCH.length; i++) d = min(d, nearest(p, ARCH[i - 1], ARCH[i])[0] / (i < 2 ? 0.7 : 1));
  return d < 0.024;
}
/** Head, collar and shoulders: above the breast. */
function crownWeights(p, s) {
  if (p.y > 0.345) {
    // the head stands free inside the collar
    const r = hypot((p.x + 0.035) / 0.05, p.z / 0.047);
    const w = p.y > 0.405 ? 1 : smooth(0.35, 0.366, p.y) * smooth(1.12, 0.9, r);
    return { Head: w, Chest: 1 - w };
  }
  const w = 0.75 * smooth(0.085, 0.135, p.z);
  return { [`Upper${s}`]: w, Chest: 1 - w };
}
/** Bone name -> share for the vertex at `at`; `loose`: it belongs to an outer horn, which is a piece of its own. */
export function weightsOf(at, loose) {
  const s = at.z >= 0 ? 'R' : 'L';
  const p = v3([at.x, at.y, abs(at.z)]);
  if (loose) return { [`Horn${s}`]: 1 };
  if (onArch(p)) return { [`Arch${s}`]: 1 };
  // the outer horns are pieces of their own; what carries them grows out of his back
  if (p.x < -0.1 && p.y > 0.37 && p.z > 0.06) return { [`Horn${s}`]: 1 };
  const stalk = nearest(p, HORN, v3([-0.13, 0.42, 0.085]));
  if (p.x < -0.088 && p.y > 0.3 && stalk[0] < 0.03) {
    const w = smooth(0, 0.35, stalk[1]);
    return { [`Horn${s}`]: w, Chest: 1 - w };
  }
  if (p.y > 0.262) return crownWeights(p, s);
  return p.z > edgeAt(p.y) ? handWeights(p, s) : robeWeights(at);
}
