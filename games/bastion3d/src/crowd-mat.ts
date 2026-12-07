// Crowd material (TSL): the game's gaits (walk / attack / die / idle per kind) for figure crowdPosition, and skin
// shading with noise, veins, glowing eyes and a rim light.

import { crowdPosition, type PoseAngles, strideKnees } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { bumpNormal, fbm, opaque, snoise, sstep, uRgb } from '@wc3dev/render';
import {
  abs,
  attribute,
  clamp,
  cos,
  dot,
  exp,
  float,
  fract,
  If,
  max,
  mix,
  positionGeometry,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  step,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ANIM } from './anim-mode.ts';
import { CORPSE_SINK } from './data/view.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
type Rgb = readonly [number, number, number];

type CrowdKind = 'zombie' | 'soldier' | 'runner';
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

function soldierWalk(A: PoseAngles, ph: F): void {
  const s = sin(ph);
  A.armL.assign(s.mul(0.04).sub(0.55));
  A.elbowL.assign(0.8);
  A.armR.assign(s.mul(-0.04).sub(0.45));
  A.elbowR.assign(0.55);
  A.lean.assign(0.08);
  A.roll.assign(s.mul(0.04));
  strideKnees(A, ph, 0.75);
}

function runnerWalk(A: PoseAngles, ph: F): void {
  const s = sin(ph);
  A.legL.assign(s.mul(0.95));
  A.legR.assign(s.mul(-0.95));
  A.armL.assign(s.negate().mul(0.7).sub(1.2));
  A.armR.assign(s.mul(0.7).sub(1.2));
  A.elbowL.assign(s.negate().mul(0.3).add(1.1));
  A.elbowR.assign(s.mul(0.3).add(1.1));
  A.lean.assign(0.55);
  A.roll.assign(s.mul(0.06));
  A.headX.assign(-0.35);
  strideKnees(A, ph, 1.2, 0.2);
}

function zombieWalk(A: PoseAngles, ph: F, vr: F): void {
  const s = sin(ph);
  const sway = (k: number): F =>
    sin(ph.mul(0.5).add(k).add(vr.mul(6)))
      .mul(0.2)
      .toVar();
  const l = sway(0);
  const r = sway(1.7);
  A.armL.assign(l.sub(1.2));
  A.armR.assign(r.sub(1.05));
  A.elbowL.assign(l.mul(0.8).add(0.35));
  A.elbowR.assign(r.mul(0.8).add(0.25));
  A.armLz.assign(0.12);
  A.armRz.assign(-0.12);
  A.lean.assign(cos(ph.mul(2)).mul(0.06).add(0.25));
  A.roll.assign(s.mul(0.12));
  A.headX.assign(
    sin(ph.mul(0.37).add(vr.mul(9)))
      .mul(0.15)
      .add(0.25),
  );
  strideKnees(A, ph, 0.55, 0.2);
}

function walk(A: PoseAngles, kind: CrowdKind, ph: F, vr: F): void {
  const s = sin(ph);
  A.legL.assign(s.mul(0.6));
  A.legR.assign(s.mul(-0.6));
  if (kind === 'soldier') soldierWalk(A, ph);
  else if (kind === 'runner') runnerWalk(A, ph);
  else zombieWalk(A, ph, vr);
}

/** Shoulder angle plus elbow flex = forearm angle: the weapon rides the forearm, so aim = -1.5 holds it level. */
function attack(A: PoseAngles, kind: CrowdKind, atk: F, mt: F, vr: F): void {
  const u = fract(mt.div(atk).add(vr));
  if (kind === 'soldier') {
    const r = exp(u.mul(-10));
    A.armL.assign(r.mul(0.15).sub(1.0));
    A.elbowL.assign(0.55);
    A.armR.assign(r.mul(0.15).sub(0.95));
    A.elbowR.assign(r.mul(0.1).add(0.5));
    A.lean.assign(r.mul(-0.06));
    A.kneeL.assign(0.15);
    A.kneeR.assign(0.25);
  } else {
    const up = smoothstep(0, 0.45, u);
    const dn = smoothstep(0.45, 0.6, u);
    const a = mix(mix(-1.2, -2.6, up), -0.5, dn);
    A.armL.assign(a);
    A.armR.assign(a.add(0.15));
    const el = mix(mix(0.4, 0.9, up), 0.1, dn);
    A.elbowL.assign(el);
    A.elbowR.assign(el.add(0.1));
    A.lean.assign(
      float(0.18)
        .sub(up.mul(0.2))
        .add(dn.mul(0.6))
        .sub(smoothstep(0.7, 1, u).mul(0.4)),
    );
    A.headX.assign(dn.mul(0.25));
    A.kneeL.assign(dn.mul(0.3).add(0.15));
    A.kneeR.assign(0.35);
  }
  A.legL.assign(0.15);
  A.legR.assign(-0.22);
}

function die(A: PoseAngles, mt: F): void {
  const f = clamp(mt.mul(2.2), 0, 1);
  A.fall.assign(f.mul(f).mul(-1.5));
  A.armL.assign(f.mul(-2.3));
  A.armR.assign(f.mul(-2.0));
  A.elbowL.assign(f.mul(0.7));
  A.elbowR.assign(f.mul(0.4));
  A.legL.assign(f.mul(0.25));
  A.kneeL.assign(f.mul(0.6));
  A.kneeR.assign(f.mul(0.3));
  A.headX.assign(f.mul(-0.4));
  A.sink.assign(max(mt.sub(CORPSE_SINK.after), 0).mul(CORPSE_SINK.crowd));
}

function idle(A: PoseAngles, kind: CrowdKind, vr: F): void {
  const t = GU.uTime.add(vr.mul(20));
  if (kind === 'soldier') {
    const br = sin(t.mul(1.6)).mul(0.03);
    A.armL.assign(br.sub(0.35));
    A.elbowL.assign(0.7);
    A.armR.assign(br.sub(0.3));
    A.elbowR.assign(0.45);
    A.lean.assign(br.mul(0.4));
    A.headX.assign(sin(t.mul(0.4)).mul(0.08));
    A.kneeL.assign(0.06);
    A.kneeR.assign(0.1);
    return;
  }
  A.lean.assign(sin(t.mul(1.1)).mul(0.05).add(0.42));
  A.headX.assign(sin(t.mul(0.7)).mul(0.12).add(0.6));
  A.armL.assign(sin(t.mul(0.9)).mul(0.1));
  A.armR.assign(sin(t.mul(0.8).add(1)).mul(0.1));
  A.elbowL.assign(sin(t.mul(0.6)).mul(0.1).add(0.3));
  A.elbowR.assign(0.25);
  A.kneeL.assign(0.25);
  A.kneeR.assign(0.15);
  A.roll.assign(sin(t.mul(0.5)).mul(0.07));
}

/** Standard material posed and shaded on the GPU; one per figure kind (pivots and attack timing differ). */
export function crowdMat(o: CrowdMatOpts): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: o.rough ?? 0.75, metalness: 0 });
  m.positionNode = crowdPosition(o.piv, (A, { ph, mode, mt, vr }) => {
    If(mode.lessThan(ANIM.move + 0.5), () => walk(A, o.kind, ph, vr))
      .ElseIf(mode.lessThan(ANIM.attack + 0.5), () => attack(A, o.kind, uniform(o.atk), mt, vr))
      .ElseIf(mode.lessThan(ANIM.die + 0.5), () => die(A, mt))
      .Else(() => idle(A, o.kind, vr));
  });
  // per-kind numbers as uniforms: the kinds then share one fragment program
  const vary = uniform(o.vary ?? 1);
  const skin = attribute<'float'>('aSkin', 'float');
  const P = positionGeometry.mul(uniform(o.ns));
  const n1 = fbm(P);
  const n3 = snoise(P.mul(6).add(2));
  const crev = sstep(0.05, -0.5, n1);
  const shade = float(1)
    .add(n1.mul(0.3).add(n3.mul(0.1)).sub(0.18).mul(vary))
    .mul(mix(1, 0.3, crev.mul(vary.mul(0.55))));
  let vein: F = float(0);
  if (o.veins !== false) {
    const vn = abs(snoise(P.mul(1.7).add(3)));
    vein = smoothstep(0, 0.07, vn)
      .oneMinus()
      .mul(clamp(skin, 0, 1))
      .mul(smoothstep(0, 0.5, snoise(P.mul(0.6).add(2))));
  }
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  m.colorNode = opaque(tint.mul(mix(vec3(shade), vec3(0.45, 0.75, 0.4).mul(shade), vein)));
  m.roughnessNode = clamp(
    uniform(o.rough ?? 0.75)
      .add(crev.mul(0.2))
      .sub(vein.mul(0.3)),
    0.05,
    1,
  );
  const normal = bumpNormal(n1.mul(0.6).add(n3.mul(0.25)), uniform(o.bump));
  m.normalNode = normal;
  const pulse = sin(GU.uTime.mul(2).add(positionGeometry.y.mul(5)))
    .mul(0.5)
    .add(0.5);
  const fres = pow(abs(dot(normal, positionViewDirection)).oneMinus(), 3);
  m.emissiveNode = uRgb(o.glow ?? [0.3, 0.9, 0.2])
    .mul(vein.mul(pulse))
    .add(uRgb(o.eye ?? [4, 1.2, 0.2]).mul(step(1.5, skin)))
    .add(uRgb(o.rim ?? [0, 0, 0]).mul(fres));
  return m;
}
