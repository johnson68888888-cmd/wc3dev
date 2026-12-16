// The Tripo frost wyrm: one painted GLB mesh (unrigged), baked so +z is forward and the origin sits where the wings
// meet the spine. Wings, tail and neck bend in the vertex stage from four uniforms (wyrm-view.ts drives them).
import { uRgb } from '@wc3dev/render';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  abs,
  cos,
  Fn,
  normalLocal,
  normalView,
  positionGeometry,
  pow,
  sign,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import wyrmUrl from '../assets/models/frost-wyrm.glb?url';

/**
 * Body plan of the baked model, m (unscaled; wyrm-view.ts scales the root ≈ 1.14 in flight). `origin` is where the
 * wing roots meet the spine, as fractions of the source bounding box (y from the feet, z from the tail tip).
 */
export const WYRM_BODY = {
  length: 7,
  origin: { y: 0.48, z: 0.72 },
  /** |x| where the wing leaves the body; the wing bends around this line */
  shoulder: 0.84,
  /** distance past the shoulder of the wrist joint, where the outer wing starts to lag */
  wrist: [1.3, 2.3],
  /** z where the tail starts (it sways more toward the tip at `tailEnd`) */
  tail: -1.29,
  tailEnd: -4.7,
  /** z where the neck starts; it dips to breathe */
  neck: 0.85,
  /** maw, root frame */
  mouth: [0, 0.8, 1.95],
  /** the glowing soul-core inside the ribcage */
  core: { at: [0, -0.55, 0.7], r: 0.24 },
} as const;

/** Per-frame pose: wing beat and lagging outer wing (sin of the flap phase), tail phase (rad), breath opening 0–1,
 *  and the frost glow factor (魂火 stacks). */
export const WYRM_POSE = { beat: uniform(0), lag: uniform(0), tail: uniform(0), open: uniform(0), glow: uniform(1) };

const map = new THREE.Texture();

/** Rotates (a, b) by `t` rad. */
const rot = (a: THREE.Node<'float'>, b: THREE.Node<'float'>, t: THREE.Node<'float'>) => {
  const c = cos(t);
  const s = sin(t);
  return [a.mul(c).sub(b.mul(s)), a.mul(s).add(b.mul(c))] as const;
};

/** Wing beat around the shoulder line (the outer wing lags), tail sway, neck dip; normals turn with the wings. */
const bend = Fn(() => {
  const B = WYRM_BODY;
  const p = positionGeometry;
  const n = normalLocal;
  const side = sign(p.x);
  const u = abs(p.x).sub(B.shoulder);
  const wing = WYRM_POSE.beat
    .mul(0.5)
    .add(0.08)
    .mul(smoothstep(0, 0.8, u))
    .add(
      WYRM_POSE.lag
        .mul(0.45)
        .sub(0.18)
        .mul(smoothstep(B.wrist[0], B.wrist[1], u)),
    );
  const flap = wing.mul(smoothstep(-1.2, -0.2, p.y)).mul(smoothstep(-0.9, 0, p.z));
  const [wx, wy] = rot(u, p.y, flap);
  const [nx, ny] = rot(n.x.mul(side), n.y, flap);
  const t = smoothstep(-B.tail, -B.tailEnd, p.z.negate());
  const ph = WYRM_POSE.tail.sub(t.mul(2.6));
  const dip = WYRM_POSE.open.mul(-0.3).mul(smoothstep(B.neck, B.neck + 0.8, p.z));
  const [nz, ny2] = rot(p.z.sub(B.neck), wy, dip);
  const front = p.z.greaterThan(B.neck);
  const [sn, sy] = rot(n.z, ny, dip);
  normalLocal.assign(vec3(nx.mul(side), front.select(sy, ny), front.select(sn, n.z)).normalize());
  return vec3(
    wx.add(B.shoulder).mul(side).add(sin(ph).mul(0.55).mul(t).mul(t)),
    front.select(ny2, wy).add(cos(ph).mul(0.12).mul(t)),
    front.select(nz.add(B.neck), p.z),
  );
});

/** Painted bone and ice, the icy parts (bluer than they are red) and silhouette edges glowing frost-blue. */
export function wyrmMat(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, metalness: 0.08, side: THREE.DoubleSide });
  const tex = texture(map, uv()).rgb;
  const ice = smoothstep(0.04, 0.2, tex.b.sub(tex.r));
  const rim = pow(abs(normalView.z).oneMinus(), 2.2);
  m.colorNode = tex;
  m.emissiveNode = uRgb([0.1, 0.42, 0.8])
    .mul(ice.mul(0.55).add(rim.mul(0.5)))
    .mul(WYRM_POSE.glow);
  m.positionNode = bend();
  return m;
}

const floats = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute => {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
  return new THREE.BufferAttribute(out, a.itemSize);
};

/** B8 is already +z forward. Put `WYRM_BODY.origin` at 0, `length` long. */
function bake(src: THREE.Mesh, into: THREE.BufferGeometry): void {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv'] as const)
    g.setAttribute(name, floats(src.geometry.getAttribute(name)));
  g.setIndex(src.geometry.index);
  g.applyMatrix4(src.matrixWorld);
  g.computeBoundingBox();
  const b = g.boundingBox as THREE.Box3;
  const o = WYRM_BODY.origin;
  g.translate(
    -(b.min.x + b.max.x) / 2 + 0.044 * (b.max.x - b.min.x),
    -(b.min.y + (b.max.y - b.min.y) * o.y),
    -(b.min.z + (b.max.z - b.min.z) * o.z),
  );
  const k = WYRM_BODY.length / (b.max.z - b.min.z);
  g.scale(k, k, k);
  for (const name of ['position', 'normal', 'uv'] as const) into.setAttribute(name, g.getAttribute(name));
  into.setIndex(g.index);
  into.computeBoundingBox();
  into.computeBoundingSphere();
}

/** The baked geometry, filled in place by loadWyrm (the mesh is built before). */
export const wyrmGeo = new THREE.BufferGeometry();

let loaded: Promise<void> | null = null;
/** Loads the wyrm once (before warmUp, so its pipeline compiles with the rest). */
export function loadWyrm(): Promise<void> {
  loaded ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(wyrmUrl)
    .then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const mesh = gltf.scene.getObjectByName('lod0') as THREE.Mesh;
      bake(mesh, wyrmGeo);
      map.copy((mesh.material as THREE.MeshStandardMaterial).map as THREE.Texture);
      map.anisotropy = 4;
      map.needsUpdate = true;
    });
  return loaded;
}
