// Crowd material (TSL): GPU skeletal gaits (soldiers + zombies with elbow/knee bend) and multi-surface PBR shading.

import { crowdPosition, type PoseAngles } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { bumpNormal, fbm, opaque, snoise, sstep, uRgb } from '@wc3dev/render';
import {
  abs,
  attribute,
  clamp,
  cos,
  dot,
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
import { ZOMBIE_POSE } from './data/pose.ts';
import { CORPSE_SINK } from './data/view.ts';
import { soldierPose } from './soldier-pose.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
type Rgb = readonly [number, number, number];
type CrowdKind = 'zombie' | 'soldier' | 'runner';

export interface CrowdMatOpts {
  kind: CrowdKind;
  /** pivots: waist, neck, shoulder L/R, hip L/R, elbow L/R, knee L/R, right hand grip */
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
  /** emissive hit flash colour, scaled by the instance's aBlend.x (0..1); zombies only (soldiers use aBlend) */
  flash?: Rgb;
}

function zombieWalk(A: PoseAngles, runner: boolean, ph: F, vr: F): void {
  const ZP = ZOMBIE_POSE;
  const s = sin(ph);
  const c = cos(ph);
  const c2 = cos(ph.mul(2));
  if (runner) {
    A.legL.assign(s.mul(-0.9));
    A.legR.assign(s.mul(0.9));
    A.kneeL.assign(max(float(0.08), float(ZP.runKneeBase).add(c.mul(ZP.runKneeAmp))));
    A.kneeR.assign(max(float(0.08), float(ZP.runKneeBase).sub(c.mul(ZP.runKneeAmp))));
    A.armL.assign(s.mul(0.7).sub(1.2));
    A.armR.assign(s.mul(-0.7).sub(1.2));
    A.elbowL.assign(ZP.runElbow);
    A.elbowR.assign(ZP.runElbow);
    A.lean.assign(0.52);
    A.roll.assign(s.mul(0.06));
    A.twist.assign(s.mul(0.18));
    A.headX.assign(-0.32);
    A.hipY.assign(c2.mul(ZP.runBob).sub(ZP.runBob));
    return;
  }
  A.legL.assign(s.mul(-0.56));
  A.legR.assign(s.mul(0.56));
  A.kneeL.assign(max(float(0.08), float(ZP.walkKneeBase).add(c.mul(ZP.walkKneeAmp))));
  A.kneeR.assign(max(float(0.08), float(ZP.walkKneeBase).sub(c.mul(ZP.walkKneeAmp))));
  A.armL.assign(
    sin(ph.mul(0.5).add(vr.mul(6)))
      .mul(0.2)
      .sub(1.15),
  );
  A.armR.assign(
    sin(ph.mul(0.5).add(1.7).add(vr.mul(6)))
      .mul(0.2)
      .sub(1.0),
  );
  A.elbowL.assign(ZP.walkElbow);
  A.elbowR.assign(ZP.walkElbow - 0.12);
  A.armLz.assign(0.12);
  A.armRz.assign(-0.12);
  A.lean.assign(c2.mul(0.06).add(0.24));
  A.roll.assign(s.mul(0.11));
  A.headX.assign(
    sin(ph.mul(0.37).add(vr.mul(9)))
      .mul(0.15)
      .add(0.24),
  );
  A.hipY.assign(c2.mul(ZP.walkBob).sub(ZP.walkBob));
}

function zombieAttack(A: PoseAngles, atk: F, mt: F, vr: F): void {
  const ZP = ZOMBIE_POSE;
  const u = fract(mt.div(atk).add(vr));
  const up = smoothstep(0, 0.45, u);
  const dn = smoothstep(0.45, 0.6, u);
  const a = mix(mix(-1.1, -2.4, up), -0.45, dn);
  A.armL.assign(a);
  A.armR.assign(a.add(0.15));
  A.elbowL.assign(ZP.atkElbow);
  A.elbowR.assign(ZP.atkElbow);
  A.lean.assign(
    float(0.18)
      .sub(up.mul(0.2))
      .add(dn.mul(0.6))
      .sub(smoothstep(0.7, 1, u).mul(0.4)),
  );
  A.headX.assign(dn.mul(0.25));
  A.legL.assign(-0.2);
  A.legR.assign(0.22);
  A.kneeL.assign(ZP.atkKnee);
  A.kneeR.assign(ZP.atkKnee);
}

function zombieDie(A: PoseAngles, mt: F): void {
  const f = clamp(mt.mul(2.2), 0, 1);
  A.fall.assign(f.mul(f).mul(-1.5));
  A.armL.assign(f.mul(-2.3));
  A.armR.assign(f.mul(-2.0));
  A.elbowL.assign(f.mul(-0.45));
  A.elbowR.assign(f.mul(-0.55));
  A.legL.assign(f.mul(0.25));
  A.kneeL.assign(f.mul(0.35));
  A.kneeR.assign(f.mul(0.45));
  A.headX.assign(f.mul(-0.4));
  A.sink.assign(max(mt.sub(CORPSE_SINK.after), 0).mul(CORPSE_SINK.crowd));
}

function zombieIdle(A: PoseAngles, vr: F): void {
  const ZP = ZOMBIE_POSE;
  const t = GU.uTime.add(vr.mul(20));
  A.lean.assign(sin(t.mul(1.1)).mul(0.05).add(0.4));
  A.headX.assign(sin(t.mul(0.7)).mul(0.12).add(0.55));
  A.armL.assign(sin(t.mul(0.9)).mul(0.1));
  A.armR.assign(sin(t.mul(0.8).add(1)).mul(0.1));
  A.elbowL.assign(ZP.idleElbow);
  A.elbowR.assign(ZP.idleElbow);
  A.kneeL.assign(ZP.idleKnee);
  A.kneeR.assign(ZP.idleKnee);
  A.roll.assign(sin(t.mul(0.5)).mul(0.07));
}

/** Surface shading nodes driven by `aSkin`: 0 cloth, 1 skin (+ veins), 2 emissive glow, 3 PBR metal, 4 leather/wood. */
function applyShading(m: THREE.MeshStandardNodeMaterial, o: CrowdMatOpts): void {
  const vary = uniform(o.vary ?? 1);
  const skin = attribute<'float'>('aSkin', 'float');
  const isSkin = step(0.5, skin).mul(step(skin, 1.5));
  const isGlow = step(1.5, skin).mul(step(skin, 2.5));
  const isMetal = step(2.5, skin).mul(step(skin, 3.5));
  const isLeather = step(3.5, skin);
  const P = positionGeometry.mul(uniform(o.ns));
  const n1 = fbm(P);
  const n3 = snoise(P.mul(6).add(2));
  const crev = sstep(0.05, -0.5, n1);
  const shade = float(1)
    .add(n1.mul(0.3).add(n3.mul(0.1)).sub(0.18).mul(vary))
    .mul(mix(1, 0.35, crev.mul(vary.mul(0.5))));
  let vein: F = float(0);
  if (o.veins !== false) {
    const vn = abs(snoise(P.mul(1.7).add(3)));
    vein = smoothstep(0, 0.07, vn)
      .oneMinus()
      .mul(isSkin)
      .mul(smoothstep(0, 0.5, snoise(P.mul(0.6).add(2))));
  }
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  // subtle brushed metallic sheen so steel & brass gleam crisply under night lighting without hotspot glare
  const surfShade = mix(shade, mix(float(1), shade, 0.5), isMetal);
  m.colorNode = opaque(tint.mul(mix(vec3(surfShade), vec3(0.45, 0.75, 0.4).mul(shade), vein)));
  m.metalnessNode = isMetal.mul(0.66).add(isLeather.mul(0.08));
  const baseRough = mix(mix(uniform(o.rough ?? 0.8), float(0.62), isSkin), float(0.46), isLeather);
  const rough = mix(baseRough, float(0.38), isMetal);
  m.roughnessNode = clamp(rough.add(crev.mul(0.16)).sub(vein.mul(0.3)), 0.12, 1);
  const normal = bumpNormal(n1.mul(0.6).add(n3.mul(0.25)), uniform(o.bump).mul(mix(float(1), float(0.35), isMetal)));
  m.normalNode = normal;
  const pulse = sin(GU.uTime.mul(2).add(positionGeometry.y.mul(5)))
    .mul(0.5)
    .add(0.5);
  const fres = pow(abs(dot(normal, positionViewDirection)).oneMinus(), 3);
  const rimBoost = float(1).add(isMetal.mul(0.55));
  m.emissiveNode = uRgb(o.glow ?? [0.3, 0.9, 0.2])
    .mul(vein.mul(pulse))
    .add(uRgb(o.eye ?? [4, 1.2, 0.2]).mul(isGlow))
    .add(uRgb(o.rim ?? [0, 0, 0]).mul(fres.mul(rimBoost)))
    .add(o.flash ? uRgb(o.flash).mul(attribute<'vec4'>('aBlend', 'vec4').x).mul(fres.mul(2).add(0.5)) : vec3(0));
}

/** Standard material posed and shaded on the GPU; one per figure kind (pivots and attack timing differ). */
export function crowdMat(o: CrowdMatOpts): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: o.rough ?? 0.78, metalness: 0 });
  const atk = uniform(o.atk);
  m.positionNode = crowdPosition(o.piv, (A, anim) => {
    if (o.kind === 'soldier') {
      soldierPose(A, anim);
      return;
    }
    const { ph, mode, mt, vr } = anim;
    If(mode.lessThan(ANIM.move + 0.5), () => zombieWalk(A, o.kind === 'runner', ph, vr))
      .ElseIf(mode.lessThan(ANIM.attack + 0.5), () => zombieAttack(A, atk, mt, vr))
      .ElseIf(mode.lessThan(ANIM.die + 0.5), () => zombieDie(A, mt))
      .Else(() => zombieIdle(A, vr));
  });
  applyShading(m, o);
  return m;
}
