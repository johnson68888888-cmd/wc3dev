// Flames: every camera-facing flame quad of a scene in one InstancedMesh (one draw call), refilled each frame.
import { abs, attribute, dot, mix, modelPosition, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { setInstance, showInstances, uploadFirst } from './instance.ts';
import { sstep } from './math.ts';
import { fbm } from './noise.ts';

/**
 * Additive flame for a camera-facing plane. Noise seed: `seed`, else the mesh position (one material serves every
 * flame mesh).
 */
function flameMat(time: THREE.Node<'float'>, seed?: THREE.Node<'float'>): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.blending = THREE.AdditiveBlending;
  m.side = THREE.DoubleSide;
  // additive: face order does not matter, so one pass (one pipeline, one draw call)
  m.forceSinglePass = true;
  const p = vec2(uv().x.mul(2).sub(1), uv().y);
  const s = seed ?? dot(modelPosition, vec3(1.7, 0.31, 2.3));
  const n = fbm(vec3(p.x.mul(2.2), p.y.mul(2.5).sub(time.mul(2.8)), s));
  const w = p.y.oneMinus().mul(0.62).add(0.04);
  const x = abs(p.x.add(n.mul(0.35).mul(p.y)));
  const body = smoothstep(w.mul(0.25), w, x)
    .oneMinus()
    .mul(sstep(1, 0.2, p.y.add(n.mul(0.35))))
    .mul(smoothstep(0, 0.12, p.y));
  const col = mix(vec3(1, 0.32, 0.05), vec3(1, 0.84, 0.44), smoothstep(0.28, 0.88, body));
  m.colorNode = vec4(col.mul(body).mul(3.2), body);
  return m;
}

/** Each frame: `push` every visible flame, then `end()`. Flames beyond `max` are dropped. */
export class Flames {
  readonly mesh: THREE.InstancedMesh;
  private readonly seeds: THREE.InstancedBufferAttribute;
  private n = 0;

  /** `w` × `h`: quad size at scale 1, its base at the pushed position. */
  constructor(time: THREE.Node<'float'>, max: number, w: number, h: number) {
    const geo = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
    this.seeds = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    geo.setAttribute('aSeed', this.seeds);
    this.mesh = new THREE.InstancedMesh(geo, flameMat(time, attribute<'float'>('aSeed')), max);
    showInstances(this.mesh, 0);
    // flames sit anywhere in the scene and the set changes every frame: no bounds to keep
    this.mesh.frustumCulled = false;
  }

  /** A flame with its base at (x, y, z), scale `s`, turned about Y to face `eye`; `seed` varies its flicker. */
  push(x: number, y: number, z: number, s: number, seed: number, eye: THREE.Vector3): void {
    const i = this.n;
    if (i >= this.seeds.count) return;
    this.n++;
    setInstance(this.mesh, i, x, y, z, Math.atan2(eye.x - x, eye.z - z), s);
    this.seeds.setX(i, seed);
  }

  /** Draws the flames pushed since the last `end()`. */
  end(): void {
    showInstances(this.mesh, this.n);
    uploadFirst(this.seeds, this.n);
    this.n = 0;
  }
}
