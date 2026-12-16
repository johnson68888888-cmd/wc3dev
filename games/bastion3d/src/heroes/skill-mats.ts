// Geometry and shaders for the watcher's light, fire rain and the iron guard's armour.
import { type FxIn, fbm, snoise, sstep, uRgb, voronoiEdge } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  abs,
  clamp,
  exp,
  float,
  max,
  mix,
  normalView,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { DAWN_FX, FLARE_FX, GUARD_FX, PIERCE_FX } from '../data/skill-fx.ts';
import { SKILL } from '../data/skills.ts';
import { GU } from '../render/uniforms.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;

/** A flat and an upright unit quad crossed along +z, z in [0, 1] (seen from above and from the side). */
export function streakGeo(): THREE.BufferGeometry {
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  const up = new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2).translate(0, 0, 0.5);
  return mergeGeometries([flat, up]);
}
/** Unit disc in XZ. */
export const discGeo = (): THREE.BufferGeometry => new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2);
/** Open unit cylinder standing on y = 0, 1 tall. */
export const pillarGeo = (): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0);

function additive(color: V3, side: THREE.Side = THREE.DoubleSide): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side });
  m.blending = THREE.AdditiveBlending;
  // additive: face order does not matter, so double-sided ones draw in one pass (one pipeline, one draw call)
  m.forceSinglePass = true;
  m.colorNode = vec4(color, 1);
  return m;
}
/** 0 at a streak's axis, 1 at its edges. */
const across = (): F => max(abs(positionGeometry.x), abs(positionGeometry.y)).mul(2);

/** Pierce: a bright bolt racing along the streak (z: 0 hero, 1 end) with a fading trail, then the line fades. */
export function pierceGlow({ t, seed }: FxIn): V3 {
  const P = PIERCE_FX;
  const len = SKILL.pierce.len;
  const age = t.mul(P.flight + P.fade);
  const a = positionGeometry.z;
  const head = clamp(age.div(P.flight), 0, 1);
  const behind = head.sub(a);
  const shown = smoothstep(-0.01, 0, behind);
  const trail = sstep(P.trail / len, 0, behind)
    .add(0.22)
    .mul(shown);
  const fade = sstep(P.flight + P.fade, P.flight, age);
  const x = across();
  const streak = snoise(vec3(a.mul(len * 0.5).sub(age.mul(40)), x.mul(2), seed.mul(17)))
    .mul(0.4)
    .add(0.6);
  const bolt = exp(abs(a.sub(head)).mul(-len * 0.9))
    .mul(pow(x.oneMinus(), 3))
    .mul(3);
  const glow = trail.mul(pow(x.oneMinus(), 2)).mul(streak).add(bolt).mul(fade);
  return mix(uRgb(P.edge), uRgb(P.core), pow(x.oneMinus(), 6)).mul(glow);
}

/** A falling meteor streak: head at z = 0 (geometry shifted back by 1), red tail, flickering. */
export function meteorGlow({ t, seed }: FxIn): V3 {
  const M = FLARE_FX;
  const a = positionGeometry.z.add(1);
  const x = across();
  const flick = snoise(vec3(a.mul(6).sub(GU.uTime.mul(25)), seed.mul(13), 0))
    .mul(0.35)
    .add(0.65);
  const smoke = fbm(vec3(x.mul(4.3), a.mul(7).sub(GU.uTime.mul(14)), seed.mul(5)));
  const body = pow(a, 1.2).mul(pow(x.oneMinus(), 1.3)).mul(smoke.add(flick).saturate());
  const head = exp(a.oneMinus().mul(-M.len * 1.4))
    .mul(pow(x.oneMinus(), 3))
    .mul(0.89);
  const col = mix(uRgb(M.tail), uRgb(M.head), pow(a, 3));
  return col.mul(body.add(head)).mul(smoothstep(0, 0.08, t));
}

/** Burning ground of a fire rain patch: ember glow under drifting noise, molten cracks, fade in and out. */
export function burnGlow({ t, seed }: FxIn): V3 {
  const B = FLARE_FX.ground;
  const p = positionGeometry.xz;
  const r = p.length();
  const n = fbm(vec3(p.mul(3).add(seed.mul(7)), GU.uTime.mul(0.5)))
    .mul(0.5)
    .add(0.5);
  // noise-warped cell borders: molten seams, thin and broken rather than a tiled pattern
  const cracks = sstep(0.06, 0.0, voronoiEdge(p.mul(4).add(n.mul(0.9)).add(seed.mul(11)))).mul(n);
  const heat = sstep(1, 0.55, r).mul(n.mul(0.75).add(0.25).add(cracks.mul(0.7)));
  const pulse = sin(GU.uTime.mul(9).add(n.mul(6)))
    .mul(0.15)
    .add(0.85);
  const life = smoothstep(0, B.fadeIn, t).mul(sstep(1, B.fadeOut, t));
  return mix(uRgb(B.deep), uRgb(B.hot), heat.mul(heat)).mul(heat.mul(pulse).mul(life));
}

/** Dawn light pillar (grown by pillarShape): rays streaming upward, brighter at its silhouette, fading from the top. */
export function pillarGlow({ t }: FxIn): V3 {
  const D = DAWN_FX.pillar;
  const p = positionGeometry;
  const rays = snoise(vec3(p.x.mul(3), p.z.mul(3), p.y.mul(7).sub(GU.uTime.mul(3))))
    .mul(0.45)
    .add(0.55);
  const rim = pow(abs(normalView.z).oneMinus(), 1.5).mul(0.65).add(0.35);
  const flash = smoothstep(0, 0.04, t).mul(pow(t.oneMinus(), 1.6));
  const i = pow(p.y.oneMinus(), 1.6)
    .mul(smoothstep(0, 0.03, p.y))
    .mul(rays)
    .mul(rim)
    .mul(flash);
  return uRgb(D.color).mul(i);
}
/** The pillar rises in `rise` of its life and widens from r0 to r1 (ease out). */
export function pillarShape(t: number, k: Float32Array): void {
  const D = DAWN_FX.pillar;
  const w = 1 + (D.r1 / D.r0 - 1) * (1 - (1 - t) ** 3);
  k[0] = w;
  k[1] = Math.min(1, t / D.rise) ** 0.5;
  k[2] = w;
}

/** Broken sunlight under the wings. Narrow shafts separate into patches of light on the ground. */
export function sunGlow({ t }: FxIn): V3 {
  const D = DAWN_FX.disc;
  const p = positionGeometry.xz;
  const r = p.length();
  const lit = sstep(1, 0.74, r).mul(sstep(0.14, 0, r.sub(t.div(D.grow))));
  const n = fbm(vec3(p.x.mul(8).add(p.y.mul(3)), p.y.mul(2.3), t.mul(1.62)));
  const streak = sin(p.x.mul(33).add(p.y.mul(11)).add(n.mul(3.1)));
  const caustic = pow(streak.mul(0.5).add(0.5), 4).mul(0.65).add(0.19);
  const veil = smoothstep(-0.28, 0.54, n).mul(caustic).mul(lit);
  return uRgb(D.color).mul(veil.add(exp(r.mul(-6)).mul(0.23)).mul(pow(t.oneMinus(), 1.9)));
}

/** Upper unit hemisphere (the ward dome). */
export const domeGeo = (): THREE.BufferGeometry => new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2);

/** 盾墙 ward: bright where the dome is seen edge-on, bands rising up it; k (0..1) fades it in and out. */
export function wardMat(k: F): THREE.MeshBasicNodeMaterial {
  const W = GUARD_FX.ward;
  const rim = pow(float(1).sub(abs(normalView.z)), 2.5);
  const bands = pow(
    sin(positionGeometry.y.mul(W.bands).sub(GU.uTime.mul(3)))
      .mul(0.5)
      .add(0.5),
    6,
  );
  const top = smoothstep(1, 0.6, positionGeometry.y);
  return additive(uRgb(W.color).mul(rim.mul(1.4).add(bands.mul(0.35)).add(0.04).mul(top).mul(k)));
}

/** Hot chevrons below the armoured feet, breaking into sparks along the edges. */
export function auraMat(k: F): THREE.MeshBasicNodeMaterial {
  const A = GUARD_FX.aura;
  const p = positionGeometry.xz;
  const u = abs(p.x).add(abs(p.y).mul(0.88));
  const n = snoise(vec3(p.mul(7.3), GU.uTime.mul(0.68)));
  const edge = exp(abs(u.sub(0.67)).mul(-45)).add(exp(abs(u.sub(0.55)).mul(-56)).mul(0.46));
  const fill = sstep(0.97, 0.14, u).mul(n.add(0.55).saturate());
  const glow = edge
    .mul(smoothstep(-0.09, 0.32, n))
    .mul(0.7)
    .add(fill.mul(0.44));
  const m = additive(uRgb(A.color).mul(glow.mul(k)), THREE.FrontSide);
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  return m;
}
