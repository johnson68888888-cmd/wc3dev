// Geometry and shaders for the watcher's light, fire rain and the iron guard's armour.
import { type FxIn, fbm, snoise, sstep, uRgb } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, exp, max, mix, normalView, positionGeometry, pow, sin, smoothstep, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { DAWN_FX, FLARE_FX } from '../data/skill-fx.ts';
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

/** 0 at a streak's axis, 1 at its edges. */
const across = (): F => max(abs(positionGeometry.x), abs(positionGeometry.y)).mul(2);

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
