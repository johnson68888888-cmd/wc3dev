// Crowd pose (TSL): hierarchical GPU skeletal FK (weapon -> elbows/knees -> shoulders/hips/neck -> torso -> root).
import type { Vec3 } from '@wc3dev/procgeo';
import {
  attribute,
  clamp,
  cos,
  Fn,
  float,
  mix,
  normalize,
  normalLocal,
  positionGeometry,
  select,
  sin,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { CAPE_PIV, PAD_FOLLOW, WAIST_BAND } from './rig.ts';

type F = THREE.Node<'float'>;
type V = THREE.Node<'vec3'>;
type B = THREE.Node<'bool'>;

const rotX = (v: V, a: F): V => {
  const c = cos(a);
  const s = sin(a);
  return vec3(v.x, c.mul(v.y).sub(s.mul(v.z)), s.mul(v.y).add(c.mul(v.z)));
};
const rotY = (v: V, a: F): V => {
  const c = cos(a);
  const s = sin(a);
  return vec3(c.mul(v.x).add(s.mul(v.z)), v.y, s.negate().mul(v.x).add(c.mul(v.z)));
};
const rotZ = (v: V, a: F): V => {
  const c = cos(a);
  const s = sin(a);
  return vec3(c.mul(v.x).sub(s.mul(v.y)), s.mul(v.x).add(c.mul(v.y)), v.z);
};

/** Joint angles and offsets of one pose (rad / m, all 0 = rest); shader variables for gaits to `assign`. */
function angles() {
  const f = (): F => float(0).toVar();
  return {
    legL: f(),
    legR: f(),
    legLz: f(),
    legRz: f(),
    kneeL: f(),
    kneeR: f(),
    armL: f(),
    armR: f(),
    armLy: f(),
    armRy: f(),
    armLz: f(),
    armRz: f(),
    elbowL: f(),
    elbowR: f(),
    wpnX: f(),
    wpnY: f(),
    wpnZ: f(),
    wpnRecoil: f(),
    lean: f(),
    twist: f(),
    roll: f(),
    headX: f(),
    headY: f(),
    hipX: f(),
    hipY: f(),
    fall: f(),
    sink: f(),
    /** cape: swing back at the hem, ripple amplitude and phase (rad) */
    cape: f(),
    capeWave: f(),
    capePh: f(),
  };
}
export type PoseAngles = ReturnType<typeof angles>;

/** A Crowd instance's per-instance animation inputs: phase, mode, mode time, variation, and 4 blend floats (aBlend). */
export interface CrowdAnim {
  ph: F;
  mode: F;
  mt: F;
  vr: F;
  b0: F;
  b1: F;
  b2: F;
  b3: F;
}

interface Masks {
  head: B;
  wpn: B;
  foreL: B;
  foreR: B;
  shinL: B;
  shinR: B;
  armL: B;
  armR: B;
  legL: B;
  legR: B;
  upper: B;
  cape: B;
  padL: B;
  padR: B;
}

/** Per-vertex part membership masks for the 14-part hierarchy. */
function partMasks(part: F): Masks {
  const head = part.greaterThan(0.5).and(part.lessThan(1.5));
  const wpn = part.greaterThan(5.5).and(part.lessThan(6.5));
  const foreL = part.greaterThan(6.5).and(part.lessThan(7.5));
  const foreR = part.greaterThan(7.5).and(part.lessThan(8.5)).or(wpn);
  const shinL = part.greaterThan(8.5).and(part.lessThan(9.5));
  const shinR = part.greaterThan(9.5).and(part.lessThan(10.5));
  const cape = part.greaterThan(10.5).and(part.lessThan(11.5));
  const padL = part.greaterThan(11.5).and(part.lessThan(12.5));
  const padR = part.greaterThan(12.5);
  const armL = part.greaterThan(1.5).and(part.lessThan(2.5)).or(foreL);
  const armR = part.greaterThan(2.5).and(part.lessThan(3.5)).or(foreR);
  const legL = part.greaterThan(3.5).and(part.lessThan(4.5)).or(shinL);
  const legR = part.greaterThan(4.5).and(part.lessThan(5.5)).or(shinR);
  const upper = part
    .lessThan(3.5)
    .or(part.greaterThan(5.5).and(part.lessThan(8.5)))
    .or(part.greaterThan(10.5));
  return { head, wpn, foreL, foreR, shinL, shinR, armL, armR, legL, legR, upper, cape, padL, padR };
}

const CAPE_LEN = 1.3;
/** Cape vertices turn about the hinge by an angle growing with their drop below it: the cloth curves. */
function capeBend(A: PoseAngles, m: Masks, piv: V, p: V, n: V): [V, V] {
  const drop = clamp(piv.y.sub(p.y), 0, CAPE_LEN);
  const k = drop.div(CAPE_LEN);
  const wave = sin(A.capePh.sub(drop.mul(5)).add(p.x.mul(4)));
  const a = select(m.cape, A.cape.add(A.capeWave.mul(wave)).mul(k), 0);
  return [rotX(p.sub(piv), a).add(piv), rotX(n, a)];
}

/** Stage 1: local weapon recoil (+y in rest = back along barrel) and grip orientation around the right hand. */
function applyWeapon(A: PoseAngles, m: Masks, grip: V, p0: V, n0: V): [V, V] {
  const rec = select(m.wpn, A.wpnRecoil, 0);
  const wx = select(m.wpn, A.wpnX, 0);
  const wy = select(m.wpn, A.wpnY, 0);
  const wz = select(m.wpn, A.wpnZ, 0);
  const shifted = vec3(p0.x, p0.y.add(rec), p0.z);
  const p = rotY(rotZ(rotX(shifted.sub(grip), wx), wz), wy).add(grip);
  const n = rotY(rotZ(rotX(n0, wx), wz), wy);
  return [p, n];
}

/** Stage 2: forearm / shin rotations about the elbow / knee joints. */
function applyDistal(A: PoseAngles, m: Masks, pv: (i: number) => V, p0: V, n0: V): [V, V] {
  const da = select(
    m.foreL,
    A.elbowL,
    select(m.foreR, A.elbowR, select(m.shinL, A.kneeL, select(m.shinR, A.kneeR, 0))),
  );
  const dp = select(m.foreL, pv(6), select(m.foreR, pv(7), select(m.shinL, pv(8), select(m.shinR, pv(9), vec3(0)))));
  return [rotX(p0.sub(dp), da).add(dp), rotX(n0, da)];
}

/** Upper-arm angle for arm / shoulder-plate vertices (the plate takes PAD_FOLLOW of it), else `rest`. */
const armAngle = (m: Masks, l: F, r: F, rest: F | number): F =>
  select(m.armL, l, select(m.armR, r, select(m.padL, l.mul(PAD_FOLLOW), select(m.padR, r.mul(PAD_FOLLOW), rest)))) as F;

/** Stage 3: shoulder / hip / neck rotations (applied to both upper and distal segments). */
function applyProximal(A: PoseAngles, m: Masks, pv: (i: number) => V, p0: V, n0: V): [V, V] {
  const ax = armAngle(m, A.armL, A.armR, select(m.legL, A.legL, select(m.legR, A.legR, select(m.head, A.headX, 0))));
  const ay = armAngle(m, A.armLy, A.armRy, select(m.head, A.headY, 0));
  const az = armAngle(m, A.armLz, A.armRz, select(m.legL, A.legLz, select(m.legR, A.legRz, 0)));
  const piv = select(
    m.armL.or(m.padL),
    pv(2),
    select(m.armR.or(m.padR), pv(3), select(m.legL, pv(4), select(m.legR, pv(5), select(m.head, pv(1), vec3(0))))),
  );
  return [rotY(rotX(rotZ(p0.sub(piv), az), ax), ay).add(piv), rotY(rotX(rotZ(n0, az), ax), ay)];
}

/** Full hierarchical pose: weapon -> elbows/knees -> shoulders/hips/neck -> torso lean/roll/twist -> root. */
function applyPose(A: PoseAngles, pv: (i: number) => V, part: F, p0: V, n0: V): [V, V] {
  const m = partMasks(part);
  let [p, n] = applyWeapon(A, m, pv(10), p0, n0);
  [p, n] = applyDistal(A, m, pv, p, n);
  [p, n] = applyProximal(A, m, pv, p, n);
  [p, n] = capeBend(A, m, pv(11), p, n);
  // the torso below the waist pivot is the pelvis: skirts and tassets hang from it instead of swinging back into
  // the thighs when the chest leans or turns
  const pelvis = part.lessThan(0.5);
  const k = select(pelvis, smoothstep(pv(0).y.sub(WAIST_BAND[0]), pv(0).y.add(WAIST_BAND[1]), p0.y), 1);
  const lean = select(m.upper, A.lean.mul(k), 0);
  const roll = select(m.upper, A.roll.mul(k), 0);
  const twist = select(m.upper, A.twist.mul(k), 0);
  p = rotY(rotZ(rotX(p.sub(pv(0)), lean), roll), twist).add(pv(0));
  n = rotY(rotZ(rotX(n, lean), roll), twist);
  p = vec3(p.x.add(A.hipX), p.y.add(A.hipY), p.z);
  p = rotX(p, A.fall);
  n = rotX(n, A.fall);
  return [vec3(p.x, p.y.sub(A.sink), p.z), n];
}

export interface CrowdPoseOpts {
  /** blend each vertex with its second part (`aPart2`, from `blendJoints`): smooth joints, twice the vertex work */
  blend?: boolean;
}

/** The pose of the geometry's vertex: by its part, or blended with its second part across a joint. */
function posed(A: PoseAngles, piv: readonly Vec3[], blend: boolean): [V, V] {
  // pivots as uniforms: figures that differ only in proportions share one program (12th: the cape hinge)
  const pvs = [...piv.slice(0, 11), piv[11] ?? CAPE_PIV].map((v) => uniform(new THREE.Vector3(...v)));
  const pv = (i: number): V => pvs[i];
  const n0 = attribute<'vec3'>('normal', 'vec3');
  const [p, n] = applyPose(A, pv, attribute<'float'>('aPart', 'float'), positionGeometry, n0);
  if (!blend) return [p, n];
  const b = attribute<'vec2'>('aPart2', 'vec2');
  const [p2, n2] = applyPose(A, pv, b.x, positionGeometry, n0);
  return [mix(p, p2, b.y), normalize(mix(n, n2, b.y))];
}

/**
 * `positionNode` for a Crowd material: `pose` sets joint angles from the instance's anim / blend inputs, the figure's
 * 11-part skeleton transforms about `piv` (a build's `FigureRig.piv`, or FIG_PIV), then the instance's yaw, scale and
 * position apply.
 */
export function crowdPosition(
  piv: readonly Vec3[],
  pose: (A: PoseAngles, anim: CrowdAnim) => void,
  o: CrowdPoseOpts = {},
): V {
  return Fn(() => {
    const anim = attribute<'vec4'>('aAnim', 'vec4');
    const blend = attribute<'vec4'>('aBlend', 'vec4');
    const xf = attribute<'vec4'>('aXf', 'vec4');
    const sc = attribute<'vec4'>('aTint', 'vec4').w;
    const A = angles();
    pose(A, {
      ph: anim.x,
      mode: anim.y,
      mt: anim.z,
      vr: anim.w,
      b0: blend.x,
      b1: blend.y,
      b2: blend.z,
      b3: blend.w,
    });
    const [p, n] = posed(A, piv, o.blend === true);
    const yawed = (v: V): V => rotY(v, xf.w);
    normalLocal.assign(yawed(n));
    return yawed(p).mul(sc).add(xf.xyz);
  })();
}
