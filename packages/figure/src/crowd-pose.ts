// Crowd pose (TSL): joint angles set per instance by the game's gaits, applied to the figure's rig parts on the GPU.
import type { Vec3 } from '@wc3dev/procgeo';
import {
  attribute,
  clamp,
  cos,
  Fn,
  float,
  normalLocal,
  positionGeometry,
  select,
  sin,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { CAPE_PIV, JOINT } from './rig.ts';

type F = THREE.Node<'float'>;
type V = THREE.Node<'vec3'>;

const rotX = (v: V, a: F): V => {
  const c = cos(a);
  const s = sin(a);
  return vec3(v.x, c.mul(v.y).sub(s.mul(v.z)), s.mul(v.y).add(c.mul(v.z)));
};
const rotZ = (v: V, a: F): V => {
  const c = cos(a);
  const s = sin(a);
  return vec3(c.mul(v.x).sub(s.mul(v.y)), s.mul(v.x).add(c.mul(v.y)), v.z);
};

/** Joint angles of one pose, rad (all 0 = rest); shader variables for the gait to `assign`. */
function angles() {
  const f = (): F => float(0).toVar();
  return {
    legL: f(),
    legR: f(),
    armL: f(),
    armR: f(),
    /** arm spread about z */
    armLz: f(),
    armRz: f(),
    /** elbow flex (forearm forward / up) and knee flex (shin back), rad */
    elbowL: f(),
    elbowR: f(),
    kneeL: f(),
    kneeR: f(),
    /** upper body forward lean and side roll, about the hips pivot */
    lean: f(),
    roll: f(),
    headX: f(),
    /** whole body tipping over (death), and sinking into the ground, m */
    fall: f(),
    sink: f(),
    /** cape: swing back at the hem, ripple amplitude and phase (rad) */
    cape: f(),
    capeWave: f(),
    capePh: f(),
  };
}
export type PoseAngles = ReturnType<typeof angles>;

/**
 * Knees for a stride where `legL = sin(ph) × k` (positive = back): each knee folds while its leg swings forward,
 * `swing` at most, and keeps `base` when planted.
 */
export function strideKnees(A: PoseAngles, ph: F, swing: number, base = 0.12): void {
  const c = cos(ph);
  A.kneeL.assign(smoothstep(0, 1, c.negate()).mul(swing).add(base));
  A.kneeR.assign(smoothstep(0, 1, c).mul(swing).add(base));
}

/** A Crowd instance's `push` animation inputs: phase, mode, time in mode, variation. */
export interface CrowdAnim {
  ph: F;
  mode: F;
  mt: F;
  vr: F;
}

/** Rotates p (and n) by part: limbs about their pivot, the upper body by lean / roll, everything by the fall. */
function applyPose(A: PoseAngles, piv: readonly Vec3[], p0: V, n0: V): [V, V] {
  const part = attribute<'float'>('aPart', 'float');
  // pivots as uniforms: figures that differ only in proportions share one program
  const pvs = piv.map((v) => uniform(new THREE.Vector3(...v)));
  const pv = (i: number): V => pvs[i];
  const isArmL = part.greaterThan(1.5).and(part.lessThan(2.5));
  const isArmR = part
    .greaterThan(2.5)
    .and(part.lessThan(3.5))
    .or(part.greaterThan(5.5).and(part.lessThan(6.5)));
  const isLegL = part.greaterThan(3.5).and(part.lessThan(4.5));
  const isLegR = part.greaterThan(4.5).and(part.lessThan(5.5));
  const isHead = part.greaterThan(0.5).and(part.lessThan(1.5));
  const ax = select(
    isArmL,
    A.armL,
    select(isArmR, A.armR, select(isLegL, A.legL, select(isLegR, A.legR, select(isHead, A.headX, 0)))),
  );
  const az = select(isArmL, A.armLz, select(isArmR, A.armRz, 0));
  const pivot = select(
    isArmL,
    pv(2),
    select(isArmR, pv(3), select(isLegL, pv(4), select(isLegR, pv(5), select(isHead, pv(1), vec3(0))))),
  );
  const [p1, n1] = limbBend(A, part, piv, p0, n0);
  let p = rotX(rotZ(p1.sub(pivot), az), ax).add(pivot);
  let n = rotX(rotZ(n1, az), ax);
  [p, n] = capeBend(A, part, p, n);
  const upper = part.lessThan(3.5).or(part.greaterThan(5.5));
  const lean = select(upper, A.lean, 0);
  const roll = select(upper, A.roll, 0);
  p = rotZ(rotX(p.sub(pv(0)), lean), roll).add(pv(0));
  n = rotZ(rotX(n, lean), roll);
  p = rotX(p, A.fall);
  n = rotX(n, A.fall);
  return [vec3(p.x, p.y.sub(A.sink), p.z), n];
}

/** Half the height over which a limb tube bends at the elbow or knee (the bend is spread like skin, not hinged). */
const BEND_SPAN = 0.05;
/** Elbows and knees: limb vertices below the joint turn about it; the held weapon goes with the right forearm. */
function limbBend(A: PoseAngles, part: F, piv: readonly Vec3[], p0: V, n0: V): [V, V] {
  const el = uniform(new THREE.Vector3(...(piv[6] ?? JOINT.el(1))));
  const kn = uniform(new THREE.Vector3(...(piv[7] ?? JOINT.kn(1))));
  const isArm = part.greaterThan(1.5).and(part.lessThan(3.5));
  const isWeapon = part.greaterThan(5.5).and(part.lessThan(6.5));
  const isLeg = part.greaterThan(3.5).and(part.lessThan(5.5));
  const elbow = select(part.lessThan(2.5), A.elbowL, A.elbowR).negate();
  const knee = select(part.lessThan(4.5), A.kneeL, A.kneeR);
  const bend = select(isArm.or(isWeapon), elbow, select(isLeg, knee, 0));
  const j = select(isLeg, kn, el);
  const below = smoothstep(j.y.sub(BEND_SPAN), j.y.add(BEND_SPAN), p0.y).oneMinus();
  const a = bend.mul(select(isWeapon, 1, below));
  return [rotX(p0.sub(j), a).add(j), rotX(n0, a)];
}

const CAPE_LEN = 1.3;
/** Cape vertices turn about the hinge by an angle growing with their drop below it: the cloth curves. */
function capeBend(A: PoseAngles, part: F, p: V, n: V): [V, V] {
  const piv = uniform(new THREE.Vector3(...CAPE_PIV));
  const drop = clamp(piv.y.sub(p.y), 0, CAPE_LEN);
  const k = drop.div(CAPE_LEN);
  const wave = sin(A.capePh.sub(drop.mul(5)).add(p.x.mul(4)));
  const a = select(part.greaterThan(6.5), A.cape.add(A.capeWave.mul(wave)).mul(k), 0);
  return [rotX(p.sub(piv), a).add(piv), rotX(n, a)];
}

/**
 * `positionNode` for a Crowd material: `pose` sets the angles from the instance's anim inputs, the figure's parts
 * turn about `piv` (hips, neck, shoulder L / R, hip L / R, then optionally elbow and knee height: default JOINT),
 * forearms and shins bend at the elbows and knees, then the instance's yaw, scale and position apply.
 */
export function crowdPosition(piv: readonly Vec3[], pose: (A: PoseAngles, anim: CrowdAnim) => void): V {
  return Fn(() => {
    const anim = attribute<'vec4'>('aAnim', 'vec4');
    const xf = attribute<'vec4'>('aXf', 'vec4');
    const sc = attribute<'vec4'>('aTint', 'vec4').w;
    const A = angles();
    pose(A, { ph: anim.x, mode: anim.y, mt: anim.z, vr: anim.w });
    const [p, n] = applyPose(A, piv, positionGeometry, attribute<'vec3'>('normal', 'vec3'));
    const c = cos(xf.w);
    const s = sin(xf.w);
    const yawed = (v: V): V => vec3(c.mul(v.x).add(s.mul(v.z)), v.y, s.negate().mul(v.x).add(c.mul(v.z)));
    normalLocal.assign(yawed(n));
    return yawed(p).mul(sc).add(xf.xyz);
  })();
}
