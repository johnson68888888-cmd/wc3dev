// Forest and rocks: instanced fir / dead trees with swaying alpha-card foliage, a distant pine ring, scattered rocks.
import { rng, TAU } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import {
  clamp,
  cos,
  fwidth,
  log2,
  max,
  mix,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  texture,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type Baked, TX } from './bake.ts';
import { groundH } from './ground.ts';
import { trees, WORLD_SEED } from './grid.ts';
import { M } from './materials.ts';
import { scene } from './render.ts';
import { splatAt } from './splat.ts';
import { deadTreeGeo, pineGeos } from './tree-geo.ts';
import { GU } from './uniforms.ts';

/** Branches sway above 1 m (after instancing, so the phase also varies over the tree). */
const sway = (): THREE.Node<'vec3'> => {
  const p = positionLocal;
  const h = max(positionGeometry.y.sub(1), 0);
  const t = GU.uTime;
  const dx = sin(t.mul(1.1).add(p.x.mul(0.21)).add(p.z.mul(0.17)))
    .mul(0.025)
    .mul(h);
  const dz = cos(t.mul(0.9).add(p.x.mul(0.13)))
    .mul(0.018)
    .mul(h);
  return p.add(vec3(dx, 0, dz));
};

/** Alpha-tested branch cards; alpha sharpened by its screen derivative (crisp at any distance with coverage AA). */
function foliageMat(T: Baked): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.82, alphaTest: 0.5 });
  m.alphaToCoverage = true;
  const tc = texture(T.alb, uv());
  const u = uv().x;
  const mipK = max(0, log2(max(fwidth(uv().x), fwidth(uv().y)).mul(512)));
  const A = tc.a
    .mul(mipK.mul(0.3).add(1))
    .sub(0.42)
    .div(max(fwidth(tc.a), 0.0001))
    .add(0.5);
  const rgb = tc.rgb.mul(tc.rgb).mul(mix(0.5, 1.2, smoothstep(0, 0.9, u)));
  m.colorNode = vec4(rgb, clamp(A, 0, 1));
  m.emissiveNode = rgb.mul(vec3(0.16, 0.24, 0.16)).mul(smoothstep(0.3, 1, u));
  m.positionNode = sway();
  return m;
}

interface TreeAt {
  x: number;
  z: number;
  s: number;
  rot: number;
}
const _dummy = new THREE.Object3D();
const _c = new THREE.Color();
function instTrees(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  list: readonly TreeAt[],
  shadow: boolean,
  tint = false,
): void {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  im.castShadow = shadow;
  im.receiveShadow = true;
  list.forEach((t, i) => {
    _dummy.position.set(t.x, groundH(t.x, t.z), t.z);
    _dummy.rotation.set(0, t.rot, 0);
    _dummy.scale.setScalar(t.s);
    _dummy.updateMatrix();
    im.setMatrixAt(i, _dummy.matrix);
    if (!tint) return;
    const v = 0.8 + 0.4 * ((t.rot * 7.31) % 1);
    im.setColorAt(i, _c.setRGB(v * (0.9 + 0.25 * ((t.rot * 3.7) % 1)), v, v * 0.9));
  });
  im.computeBoundingSphere();
  scene.add(im);
}

/** Pines outside the playable map (no shadows). */
function ring(): TreeAt[] {
  const r = rng(99);
  const out: TreeAt[] = [];
  for (let i = 0; i < 2600; i++) {
    const a = r() * TAU;
    const d = 100 + r() * 70;
    const x = Math.cos(a) * d * 1.15;
    const z = Math.sin(a) * d * 1.15;
    if (Math.max(Math.abs(x), Math.abs(z)) < 99) continue;
    out.push({ x, z, s: 0.8 + r() * 0.7, rot: r() * TAU });
  }
  return out;
}

function forest(): void {
  const folMat = foliageMat(TX.needles);
  const pines = trees.filter((t) => t.kind === 0);
  const dead = trees.filter((t) => t.kind === 1);
  const half = [pines.filter((_, i) => i % 2 === 0), pines.filter((_, i) => i % 2 === 1)];
  [pineGeos(11), pineGeos(23, 8)].forEach((G, k) => {
    instTrees(G.fol, folMat, half[k], true, true);
    instTrees(G.trunk, M.bark, half[k], true);
  });
  instTrees(deadTreeGeo(), M.bark, dead, true);
  const G3 = pineGeos(37, 7);
  const far = ring();
  instTrees(G3.fol, folMat, far, false, true);
  instTrees(G3.trunk, M.bark, far, false);
}

/** Decorative rocks off the roads. */
function rocks(): void {
  const r = rng(WORLD_SEED + 5);
  const im = new THREE.InstancedMesh(blobGeo(lumpy(1, 0.6, 0.9, 0.35, 1.3, 3), 20, 14), M.rock, 320);
  im.castShadow = true;
  im.receiveShadow = true;
  let n = 0;
  for (let i = 0; i < 3000 && n < 320; i++) {
    const x = (r() - 0.5) * 186;
    const z = (r() - 0.5) * 186;
    if (Math.hypot(x, z) < 12 || splatAt(x, z, 2) > 0.3) continue;
    const s = 0.12 + r() * r() * 0.9;
    _dummy.position.set(x, -s * 0.3, z);
    _dummy.rotation.set(r(), r() * 6, r());
    _dummy.scale.setScalar(s);
    _dummy.updateMatrix();
    im.setMatrixAt(n++, _dummy.matrix);
  }
  im.count = n;
  scene.add(im);
}

forest();
rocks();
