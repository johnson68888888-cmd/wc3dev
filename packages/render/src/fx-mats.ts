// Effect materials (TSL): billboard flame and expanding ground shock ring.
import {
  abs,
  dot,
  length,
  mix,
  modelPosition,
  positionGeometry,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { sstep } from './math.ts';
import { fbm, snoise } from './noise.ts';

/**
 * Additive flame for a camera-facing plane. Noise seed: `seed`, else the mesh position (one material serves every
 * flame mesh).
 */
export function flameMat(time: THREE.Node<'float'>, seed?: THREE.Node<'float'>): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.blending = THREE.AdditiveBlending;
  m.side = THREE.DoubleSide;
  const p = vec2(uv().x.mul(2).sub(1), uv().y);
  const s = seed ?? dot(modelPosition, vec3(1.7, 0.31, 2.3));
  const n = fbm(vec3(p.x.mul(2.2), p.y.mul(2.5).sub(time.mul(2.8)), s));
  const w = p.y.oneMinus().mul(0.62).add(0.04);
  const x = abs(p.x.add(n.mul(0.35).mul(p.y)));
  const body = smoothstep(w.mul(0.25), w, x)
    .oneMinus()
    .mul(sstep(1, 0.2, p.y.add(n.mul(0.35))))
    .mul(smoothstep(0, 0.12, p.y));
  const col = mix(vec3(1, 0.18, 0.02), vec3(1, 0.75, 0.35), smoothstep(0.3, 0.9, body));
  m.colorNode = vec4(col.mul(body).mul(5), body);
  return m;
}

export interface ShockMat {
  mat: THREE.MeshBasicNodeMaterial;
  /** 0 at the start of the ring, 1 when it has faded */
  uT: THREE.UniformNode<'float', number>;
}
/** Noisy band for a unit disc in XZ; `inner` (0..1) sets where the band starts. */
export function shockMat(color: THREE.Color, blending: THREE.Blending, inner: number): ShockMat {
  const uT = uniform(1);
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending, fog: false });
  const p = positionGeometry.xz;
  const r = length(p);
  const n = snoise(vec3(p.mul(5), uT.mul(3)))
    .mul(0.5)
    .add(0.5);
  const band = smoothstep(inner, 0.93, r).mul(sstep(1, 0.94, r));
  mat.colorNode = vec4(vec3(color.r, color.g, color.b), band.mul(uT.oneMinus()).mul(n.mul(0.45).add(0.55)));
  return { mat, uT };
}
