// Pure-TS forward kinematics matching crowd-pose.ts (for pose verification tests and two-handed grip alignment).
import type { Vec3 } from '@wc3dev/procgeo';
import { PAD_FOLLOW, PART, WAIST_BAND } from './rig.ts';

/** Numeric equivalent of PoseAngles (rad, offsets in m); every field defaults to 0 (rest pose). */
export interface PoseValues {
  legL: number;
  legR: number;
  legLz: number;
  legRz: number;
  kneeL: number;
  kneeR: number;
  armL: number;
  armR: number;
  armLy: number;
  armRy: number;
  armLz: number;
  armRz: number;
  elbowL: number;
  elbowR: number;
  wpnX: number;
  wpnY: number;
  wpnZ: number;
  wpnRecoil: number;
  lean: number;
  twist: number;
  roll: number;
  headX: number;
  headY: number;
  hipX: number;
  hipY: number;
  fall: number;
  sink: number;
}

/** Zeroed rest PoseValues (optionally overridden by `over`). */
export function zeroPose(over: Partial<PoseValues> = {}): PoseValues {
  return {
    legL: 0,
    legR: 0,
    legLz: 0,
    legRz: 0,
    kneeL: 0,
    kneeR: 0,
    armL: 0,
    armR: 0,
    armLy: 0,
    armRy: 0,
    armLz: 0,
    armRz: 0,
    elbowL: 0,
    elbowR: 0,
    wpnX: 0,
    wpnY: 0,
    wpnZ: 0,
    wpnRecoil: 0,
    lean: 0,
    twist: 0,
    roll: 0,
    headX: 0,
    headY: 0,
    hipX: 0,
    hipY: 0,
    fall: 0,
    sink: 0,
    ...over,
  };
}

const rX = (v: Vec3, a: number): Vec3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]];
};
const rY = (v: Vec3, a: number): Vec3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]];
};
const rZ = (v: Vec3, a: number): Vec3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
};
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function distalOf(A: PoseValues, piv: readonly Vec3[], part: number, p: Vec3): Vec3 {
  if (part === PART.forearmL) return add(rX(sub(p, piv[6]), A.elbowL), piv[6]);
  if (part === PART.forearmR || part === PART.weapon) return add(rX(sub(p, piv[7]), A.elbowR), piv[7]);
  if (part === PART.shinL) return add(rX(sub(p, piv[8]), A.kneeL), piv[8]);
  if (part === PART.shinR) return add(rX(sub(p, piv[9]), A.kneeR), piv[9]);
  return p;
}

function proximalOf(A: PoseValues, piv: readonly Vec3[], part: number, p: Vec3): Vec3 {
  const isArmL = part === PART.armL || part === PART.forearmL;
  const isArmR = part === PART.armR || part === PART.forearmR || part === PART.weapon;
  const isLegL = part === PART.legL || part === PART.shinL;
  const isLegR = part === PART.legR || part === PART.shinR;
  if (isArmL) return add(rY(rX(rZ(sub(p, piv[2]), A.armLz), A.armL), A.armLy), piv[2]);
  if (isArmR) return add(rY(rX(rZ(sub(p, piv[3]), A.armRz), A.armR), A.armRy), piv[3]);
  if (isLegL) return add(rX(rZ(sub(p, piv[4]), A.legLz), A.legL), piv[4]);
  if (isLegR) return add(rX(rZ(sub(p, piv[5]), A.legRz), A.legR), piv[5]);
  if (part === PART.head) return add(rY(rX(sub(p, piv[1]), A.headX), A.headY), piv[1]);
  return padOf(A, piv, part, p);
}

/** Shoulder plates turn about the shoulder by PAD_FOLLOW of the upper arm's angles. */
function padOf(A: PoseValues, piv: readonly Vec3[], part: number, p: Vec3): Vec3 {
  const k = PAD_FOLLOW;
  if (part === PART.padL) return add(rY(rX(rZ(sub(p, piv[2]), A.armLz * k), A.armL * k), A.armLy * k), piv[2]);
  if (part === PART.padR) return add(rY(rX(rZ(sub(p, piv[3]), A.armRz * k), A.armR * k), A.armRy * k), piv[3]);
  return p;
}

/** Share of the chest's lean / roll / twist a torso vertex at rest height y takes (0 on the pelvis; WAIST_BAND). */
function waistShare(waist: number, y: number): number {
  const t = Math.min(1, Math.max(0, (y - waist + WAIST_BAND[0]) / (WAIST_BAND[0] + WAIST_BAND[1])));
  return t * t * (3 - 2 * t);
}

/** Evaluates a rest-space point on `part` through the exact same skeletal hierarchy as `crowdPosition`. */
export function evalPosePoint(A: PoseValues, piv: readonly Vec3[], part: number, p0: Vec3): Vec3 {
  let p = p0;
  if (part === PART.weapon) {
    const shifted: Vec3 = [p[0], p[1] + A.wpnRecoil, p[2]];
    p = add(rY(rZ(rX(sub(shifted, piv[10]), A.wpnX), A.wpnZ), A.wpnY), piv[10]);
  }
  p = distalOf(A, piv, part, p);
  p = proximalOf(A, piv, part, p);
  const upper = part <= PART.armR || (part >= PART.weapon && part <= PART.forearmR) || part >= PART.padL;
  const k = part === PART.torso ? waistShare(piv[0][1], p0[1]) : 1;
  if (upper) p = add(rY(rZ(rX(sub(p, piv[0]), A.lean * k), A.roll * k), A.twist * k), piv[0]);
  p = [p[0] + A.hipX, p[1] + A.hipY, p[2]];
  p = rX(p, A.fall);
  return [p[0], p[1] - A.sink, p[2]];
}

/** A `blendJoints` vertex (part, second part, its weight) posed as the blended crowd shader does. */
export function evalBlendedPoint(
  A: PoseValues,
  piv: readonly Vec3[],
  part: number,
  part2: number,
  w: number,
  p0: Vec3,
): Vec3 {
  const a = evalPosePoint(A, piv, part, p0);
  if (w <= 0) return a;
  const b = evalPosePoint(A, piv, part2, p0);
  return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
}

/** Torso half extents for `armClash` (m): width as a share of the shoulder pivot's distance from the middle, depth. */
const CLASH_HALF = [0.55, 0.11] as const;

/** How deep (m) the lower upper arm of side sx (+1 left) sinks into the torso in pose A (0: clear of the chest). */
export function armClash(A: PoseValues, piv: readonly Vec3[], sx: number): number {
  const sh = piv[sx > 0 ? 2 : 3];
  const el = piv[sx > 0 ? 6 : 7];
  const hx = Math.abs(sh[0] - piv[0][0]) * CLASH_HALF[0];
  let worst = 0;
  for (const t of [0.6, 0.8, 1]) {
    const q: Vec3 = [sh[0] + (el[0] - sh[0]) * t, sh[1] + (el[1] - sh[1]) * t, sh[2] + (el[2] - sh[2]) * t];
    const p = proximalOf(A, piv, sx > 0 ? PART.armL : PART.armR, q);
    const dx = hx - Math.abs(p[0] - piv[0][0]);
    const dz = CLASH_HALF[1] - Math.abs(p[2] - piv[0][2]);
    if (dx > 0 && dz > 0 && p[1] > piv[4][1] && p[1] < sh[1]) worst = Math.max(worst, Math.min(dx, dz));
  }
  return worst;
}
