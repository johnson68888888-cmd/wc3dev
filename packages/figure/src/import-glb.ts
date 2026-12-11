// Reads a humanoid GLB (meshopt allowed) into one baked geometry for importFigure: meshes merged in world space,
// a weapon vertex mask from mesh / node names, and the body material's PBR maps for a textured hero material.
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three/webgpu';

/** PBR maps of the body material (glTF: metalness in B, roughness in G of one texture). */
export interface HumanoidMaps {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  ormMap?: THREE.Texture;
  emissiveMap?: THREE.Texture;
  emissive: THREE.Color;
}

/** A GLB humanoid baked for importFigure: geometry (position, normal, uv), weapon mask (if any) and maps. */
export interface GlbHumanoid {
  geo: THREE.BufferGeometry;
  weapon?: Uint8Array;
  maps: HumanoidMaps;
}

const WEAPON_NAME = /sword|blade|weapon|axe|mace|staff|剑|武器/i;

function isWeapon(o: THREE.Object3D, re: RegExp): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (re.test(p.name)) return true;
  return false;
}

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh);
  });
  return out;
}

/** One mesh in world space: position / normal / uv arrays and its triangle indices. */
function flat(m: THREE.Mesh): { p: Float32Array; n: Float32Array; uv: Float32Array; idx: ArrayLike<number> } {
  const g = m.geometry.clone();
  g.applyMatrix4(m.matrixWorld);
  if (!g.hasAttribute('normal')) g.computeVertexNormals();
  const count = g.getAttribute('position').count;
  const uv = g.getAttribute('uv');
  return {
    p: Float32Array.from(g.getAttribute('position').array),
    n: Float32Array.from(g.getAttribute('normal').array),
    uv: uv ? Float32Array.from(uv.array) : new Float32Array(count * 2),
    idx: g.index ? g.index.array : Array.from({ length: count }, (_, i) => i),
  };
}

function mapsOf(m: THREE.Mesh | undefined): HumanoidMaps {
  const mat = (Array.isArray(m?.material) ? m.material[0] : m?.material) as THREE.MeshStandardMaterial | undefined;
  return {
    map: mat?.map ?? undefined,
    normalMap: mat?.normalMap ?? undefined,
    ormMap: mat?.roughnessMap ?? mat?.metalnessMap ?? undefined,
    emissiveMap: mat?.emissiveMap ?? undefined,
    emissive: mat?.emissive?.clone() ?? new THREE.Color(0),
  };
}

const triCount = (m: THREE.Mesh): number => (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3;

/** Merges every mesh of a parsed glTF scene; maps come from the biggest non-weapon mesh. */
function bakeHumanoid(root: THREE.Object3D, weaponName = WEAPON_NAME): GlbHumanoid {
  const meshes = meshesOf(root);
  const parts = meshes.map((m) => ({ m, w: isWeapon(m, weaponName), ...flat(m) }));
  const n = parts.reduce((s, q) => s + q.p.length / 3, 0);
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  const UV = new Float32Array(n * 2);
  const W = new Uint8Array(n);
  const I = new Uint32Array(parts.reduce((s, q) => s + q.idx.length, 0));
  let at = 0;
  let ia = 0;
  for (const q of parts) {
    const c = q.p.length / 3;
    P.set(q.p, at * 3);
    N.set(q.n, at * 3);
    UV.set(q.uv, at * 2);
    if (q.w) W.fill(1, at, at + c);
    for (let k = 0; k < q.idx.length; k++) I[ia++] = q.idx[k] + at;
    at += c;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(UV, 2));
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  const body = meshes.filter((m) => !isWeapon(m, weaponName)).sort((a, b) => triCount(b) - triCount(a))[0];
  return { geo, weapon: W.includes(1) ? W : undefined, maps: mapsOf(body) };
}

/** Parses GLB bytes (meshopt-compressed allowed) and bakes the humanoid; skins are read in their bind pose. */
export async function loadHumanoidGlb(data: ArrayBuffer, weaponName = WEAPON_NAME): Promise<GlbHumanoid> {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.parseAsync(data, '');
  return bakeHumanoid(gltf.scene, weaponName);
}
