// Hero skill fx geometry and additive TSL materials: pierce streak, meteor, burning ground, dawn pillar, sun disc,
// the iron guard's ward dome and golden aura.
import { type FxIn, fbm, snoise, sstep, uRgb, voronoiEdge } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  abs,
  atan,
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
import { DAWN_FX, FLARE_FX, GUARD_FX, PIERCE_FX } from './data/skill-fx.ts';
import { SKILL } from './data/skills.ts';
import { GU } from './uniforms.ts';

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
export function pierceMat({ t, seed }: FxIn): THREE.MeshBasicNodeMaterial {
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
  return additive(mix(uRgb(P.edge), uRgb(P.core), pow(x.oneMinus(), 6)).mul(glow));
}

/** A falling meteor streak: head at z = 0 (geometry shifted back by 1), red tail, flickering. */
export function meteorMat({ t, seed }: FxIn): THREE.MeshBasicNodeMaterial {
  const M = FLARE_FX;
  const a = positionGeometry.z.add(1);
  const x = across();
  const flick = snoise(vec3(a.mul(6).sub(GU.uTime.mul(25)), seed.mul(13), 0))
    .mul(0.35)
    .add(0.65);
  const body = pow(a, 1.6).mul(pow(x.oneMinus(), 2)).mul(flick);
  const head = exp(a.oneMinus().mul(-M.len * 1.4))
    .mul(pow(x.oneMinus(), 3))
    .mul(2.5);
  const col = mix(uRgb(M.tail), uRgb(M.head), pow(a, 3));
  return additive(col.mul(body.add(head)).mul(smoothstep(0, 0.08, t)));
}

/** Burning ground of a fire rain patch: ember glow under drifting noise, molten cracks, fade in and out. */
export function burnMat({ t, seed }: FxIn): THREE.MeshBasicNodeMaterial {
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
  const m = additive(mix(uRgb(B.deep), uRgb(B.hot), heat.mul(heat)).mul(heat.mul(pulse).mul(life)), THREE.FrontSide);
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  return m;
}

/** Dawn light pillar (grown by pillarShape): rays streaming upward, brighter at its silhouette, fading from the top. */
export function pillarMat({ t }: FxIn): THREE.MeshBasicNodeMaterial {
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
  return additive(uRgb(D.color).mul(i));
}
/** The pillar rises in `rise` of its life and widens from r0 to r1 (ease out). */
export function pillarShape(t: number, k: Float32Array): void {
  const D = DAWN_FX.pillar;
  const w = 1 + (D.r1 / D.r0 - 1) * (1 - (1 - t) ** 3);
  k[0] = w;
  k[1] = Math.min(1, t / D.rise) ** 0.5;
  k[2] = w;
}

/** Dawn sun disc: a bright front racing out to the radius, rays and a rune ring behind it, all fading. */
export function sunMat({ t }: FxIn): THREE.MeshBasicNodeMaterial {
  const D = DAWN_FX.disc;
  const p = positionGeometry.xz;
  const r = p.length();
  const front = float(1).sub(pow(clamp(t.div(D.grow), 0, 1).oneMinus(), 3));
  const inside = sstep(0, -0.04, r.sub(front));
  const fade = pow(t.oneMinus(), 1.4);
  const ang = atan(p.y, p.x);
  const rays = pow(
    sin(ang.mul(D.rays).add(GU.uTime.mul(0.7)))
      .mul(0.5)
      .add(0.5),
    8,
  ).mul(r.oneMinus());
  const ticks = smoothstep(0.3, 0.5, sin(ang.mul(72).sub(GU.uTime.mul(0.5))));
  const rune = band(r, 0.42, 0.012)
    .mul(ticks)
    .add(band(r, 0.9, 0.006))
    .add(band(r, 0.46, 0.004));
  const ring = exp(abs(r.sub(front)).mul(-22)).mul(sstep(0.6, 0.2, t).add(0.15));
  const fill = inside.mul(rays.mul(0.9).add(rune.mul(1.6)).add(0.12)).add(exp(r.mul(-7)).mul(1.4));
  const m = additive(uRgb(D.color).mul(fill.add(ring.mul(2.2)).mul(fade)), THREE.FrontSide);
  m.polygonOffset = true;
  m.polygonOffsetFactor = -3;
  return m;
}
/** 1 within ±w of radius c, soft edges. */
const band = (r: F, c: number, w: number): F => sstep(w * 2, w, abs(r.sub(c)));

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

/** 不屈 aura: a turning rayed golden ring on the unit disc; k (0..1) fades it in and out. */
export function auraMat(k: F): THREE.MeshBasicNodeMaterial {
  const A = GUARD_FX.aura;
  const p = positionGeometry.xz;
  const r = p.length();
  const ang = atan(p.y, p.x).add(GU.uTime.mul(A.spin));
  const rays = pow(sin(ang.mul(A.rays)).mul(0.5).add(0.5), 6)
    .mul(smoothstep(0.35, 0.85, r))
    .mul(sstep(1, 0.9, r));
  const ring = band(r, 0.88, 0.02).add(band(r, 0.62, 0.008));
  const m = additive(
    uRgb(A.color).mul(
      rays
        .mul(0.6)
        .add(ring.mul(1.6))
        .add(exp(r.mul(-4)).mul(0.25))
        .mul(k),
    ),
    THREE.FrontSide,
  );
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  return m;
}
