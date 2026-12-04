// Crowd material (TSL): poses figure parts per instance (walk / attack / die / idle), places the instance, and shades
// skin with noise, veins, glowing eyes and a rim light. Instances come from Crowd's per-instance attributes.
import { bumpNormal, fbm, snoise, sstep } from '@wc3dev/render';
import {
  abs,
  attribute,
  clamp,
  cos,
  dot,
  exp,
  float,
  Fn,
  fract,
  If,
  max,
  mix,
  normalLocal,
  positionGeometry,
  positionViewDirection,
  pow,
  select,
  sin,
  smoothstep,
  step,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Vec3 } from '@wc3dev/procgeo';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
type V = THREE.Node<'vec3'>;
type Rgb = readonly [number, number, number];

export type CrowdKind = 'zombie' | 'soldier' | 'runner';
export interface CrowdMatOpts {
  kind: CrowdKind;
  /** pivots: hips, neck, shoulder L / R, hip L / R */
  piv: readonly Vec3[];
  /** attack cycle (s) */
  atk: number;
  /** noise scale, bump strength, colour variation */
  ns: number;
  bump: number;
  vary?: number;
  rough?: number;
  veins?: boolean;
  glow?: Rgb;
  rim?: Rgb;
  eye?: Rgb;
}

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

/** Joint angles of one pose; every field is a shader variable assigned by the mode branches. */
function angles() {
  const f = (): F => float(0).toVar();
  return {
    legL: f(),
    legR: f(),
    armL: f(),
    armR: f(),
    armLz: f(),
    armRz: f(),
    lean: f(),
    roll: f(),
    headX: f(),
    fall: f(),
    sink: f(),
  };
}
type Angles = ReturnType<typeof angles>;

function walk(A: Angles, kind: CrowdKind, ph: F, vr: F): void {
  const s = sin(ph);
  A.legL.assign(s.mul(0.6));
  A.legR.assign(s.mul(-0.6));
  if (kind === 'soldier') {
    A.armL.assign(-0.95);
    A.armR.assign(-0.85);
    A.lean.assign(0.08);
    A.roll.assign(s.mul(0.04));
  } else if (kind === 'runner') {
    A.legL.assign(s.mul(0.95));
    A.legR.assign(s.mul(-0.95));
    A.armL.assign(sin(ph.add(Math.PI)).mul(0.7).sub(1.5));
    A.armR.assign(s.mul(0.7).sub(1.5));
    A.lean.assign(0.55);
    A.roll.assign(s.mul(0.06));
    A.headX.assign(-0.35);
  } else {
    A.armL.assign(
      sin(ph.mul(0.5).add(vr.mul(6)))
        .mul(0.2)
        .sub(1.3),
    );
    A.armR.assign(
      sin(ph.mul(0.5).add(1.7).add(vr.mul(6)))
        .mul(0.2)
        .sub(1.15),
    );
    A.armLz.assign(0.12);
    A.armRz.assign(-0.12);
    A.lean.assign(cos(ph.mul(2)).mul(0.06).add(0.25));
    A.roll.assign(s.mul(0.12));
    A.headX.assign(
      sin(ph.mul(0.37).add(vr.mul(9)))
        .mul(0.15)
        .add(0.25),
    );
  }
}

function attack(A: Angles, kind: CrowdKind, atk: number, mt: F, vr: F): void {
  const u = fract(mt.div(atk).add(vr));
  if (kind === 'soldier') {
    const r = exp(u.mul(-10));
    A.armL.assign(r.mul(0.18).sub(1.5));
    A.armR.assign(r.mul(0.18).sub(1.45));
    A.lean.assign(r.mul(-0.06));
  } else {
    const up = smoothstep(0, 0.45, u);
    const dn = smoothstep(0.45, 0.6, u);
    const a = mix(mix(-1.2, -2.6, up), -0.5, dn);
    A.armL.assign(a);
    A.armR.assign(a.add(0.15));
    A.lean.assign(
      float(0.18)
        .sub(up.mul(0.2))
        .add(dn.mul(0.6))
        .sub(smoothstep(0.7, 1, u).mul(0.4)),
    );
    A.headX.assign(dn.mul(0.25));
  }
  A.legL.assign(0.15);
  A.legR.assign(-0.22);
}

function die(A: Angles, mt: F): void {
  const f = clamp(mt.mul(2.2), 0, 1);
  A.fall.assign(f.mul(f).mul(-1.5));
  A.armL.assign(f.mul(-2.3));
  A.armR.assign(f.mul(-2.0));
  A.legL.assign(f.mul(0.25));
  A.headX.assign(f.mul(-0.4));
  A.sink.assign(max(mt.sub(2.4), 0).mul(0.6));
}

function idle(A: Angles, kind: CrowdKind, vr: F): void {
  if (kind === 'soldier') {
    A.armL.assign(-0.75);
    A.armR.assign(-0.65);
    return;
  }
  const t = GU.uTime.add(vr.mul(20));
  A.lean.assign(sin(t.mul(1.1)).mul(0.05).add(0.42));
  A.headX.assign(sin(t.mul(0.7)).mul(0.12).add(0.6));
  A.armL.assign(sin(t.mul(0.9)).mul(0.1));
  A.armR.assign(sin(t.mul(0.8).add(1)).mul(0.1));
  A.roll.assign(sin(t.mul(0.5)).mul(0.07));
}

/** Rotates p (and n) by part: limbs about their pivot, the upper body by lean / roll, everything by the fall. */
function applyPose(A: Angles, piv: readonly Vec3[], p0: V, n0: V): [V, V] {
  const part = attribute<'float'>('aPart', 'float');
  const pv = (i: number): V => vec3(...(piv[i] as Vec3));
  const isArmL = part.greaterThan(1.5).and(part.lessThan(2.5));
  const isArmR = part.greaterThan(2.5).and(part.lessThan(3.5)).or(part.greaterThan(5.5));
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
  let p = rotX(rotZ(p0.sub(pivot), az), ax).add(pivot);
  let n = rotX(rotZ(n0, az), ax);
  const upper = part.lessThan(3.5).or(part.greaterThan(5.5));
  const lean = select(upper, A.lean, 0);
  const roll = select(upper, A.roll, 0);
  p = rotZ(rotX(p.sub(pv(0)), lean), roll).add(pv(0));
  n = rotZ(rotX(n, lean), roll);
  p = rotX(p, A.fall);
  n = rotX(n, A.fall);
  return [vec3(p.x, p.y.sub(A.sink), p.z), n];
}

/** Vertex position: pose in figure space, then the instance's yaw, scale and position (aXf, aTint.w). */
function crowdPosition(o: CrowdMatOpts): V {
  return Fn(() => {
    const anim = attribute<'vec4'>('aAnim', 'vec4');
    const xf = attribute<'vec4'>('aXf', 'vec4');
    const sc = attribute<'vec4'>('aTint', 'vec4').w;
    const A = angles();
    const [ph, mode, mt, vr] = [anim.x, anim.y, anim.z, anim.w];
    If(mode.lessThan(0.5), () => walk(A, o.kind, ph, vr))
      .ElseIf(mode.lessThan(1.5), () => attack(A, o.kind, o.atk, mt, vr))
      .ElseIf(mode.lessThan(2.5), () => die(A, mt))
      .Else(() => idle(A, o.kind, vr));
    const [p, n] = applyPose(A, o.piv, positionGeometry, attribute<'vec3'>('normal', 'vec3'));
    const c = cos(xf.w);
    const s = sin(xf.w);
    const yawed = (v: V): V => vec3(c.mul(v.x).add(s.mul(v.z)), v.y, s.negate().mul(v.x).add(c.mul(v.z)));
    normalLocal.assign(yawed(n));
    return yawed(p).mul(sc).add(xf.xyz);
  })();
}

/** Standard material posed and shaded on the GPU; one per figure kind (pivots and attack timing differ). */
export function crowdMat(o: CrowdMatOpts): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: o.rough ?? 0.75, metalness: 0 });
  m.positionNode = crowdPosition(o);
  const vary = o.vary ?? 1;
  const skin = attribute<'float'>('aSkin', 'float');
  const P = positionGeometry.mul(o.ns);
  const n1 = fbm(P);
  const n3 = snoise(P.mul(6).add(2));
  const crev = sstep(0.05, -0.5, n1);
  const shade = float(1)
    .add(n1.mul(0.3).add(n3.mul(0.1)).sub(0.18).mul(vary))
    .mul(mix(1, 0.3, crev.mul(0.55 * vary)));
  let vein: F = float(0);
  if (o.veins !== false) {
    const vn = abs(snoise(P.mul(1.7).add(3)));
    vein = smoothstep(0, 0.07, vn)
      .oneMinus()
      .mul(clamp(skin, 0, 1))
      .mul(smoothstep(0, 0.5, snoise(P.mul(0.6).add(2))));
  }
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  m.colorNode = vec4(tint.mul(mix(vec3(shade), vec3(0.45, 0.75, 0.4).mul(shade), vein)), 1);
  m.roughnessNode = clamp(
    float(o.rough ?? 0.75)
      .add(crev.mul(0.2))
      .sub(vein.mul(0.3)),
    0.05,
    1,
  );
  const normal = bumpNormal(n1.mul(0.6).add(n3.mul(0.25)), o.bump);
  m.normalNode = normal;
  const pulse = sin(GU.uTime.mul(2).add(positionGeometry.y.mul(5)))
    .mul(0.5)
    .add(0.5);
  const fres = pow(abs(dot(normal, positionViewDirection)).oneMinus(), 3);
  m.emissiveNode = vec3(...(o.glow ?? [0.3, 0.9, 0.2]))
    .mul(vein.mul(pulse))
    .add(vec3(...(o.eye ?? [4, 1.2, 0.2])).mul(step(1.5, skin)))
    .add(vec3(...(o.rim ?? [0, 0, 0])).mul(fres));
  return m;
}
