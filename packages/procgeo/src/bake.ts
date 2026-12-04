// Static batching: merges a subtree's plain meshes into one mesh per material + shadow flags (fewer draw calls).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** Plain single-material meshes only: instanced / skinned meshes, points, lines and sprites are left alone. */
export function bakeable(o: THREE.Object3D): o is THREE.Mesh {
  const m = o as THREE.Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  return !!m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && !Array.isArray(m.material);
}

/** Indexed copy transformed by `mat`, keeping only `keep` attributes. */
export function copyIn(m: THREE.Mesh, mat: THREE.Matrix4, keep: ReadonlySet<string>): THREE.BufferGeometry {
  const src = m.geometry.index ? m.geometry : mergeVertices(m.geometry);
  const g = new THREE.BufferGeometry();
  for (const k of keep) g.setAttribute(k, (src.getAttribute(k) as THREE.BufferAttribute).clone());
  g.setIndex(src.index ? src.index.clone() : null);
  return g.applyMatrix4(mat);
}

/** Attribute names every geometry in the bucket has (always includes position and normal). */
export function commonAttributes(meshes: readonly THREE.Mesh[]): Set<string> {
  let keep = new Set(Object.keys((meshes[0] as THREE.Mesh).geometry.attributes));
  for (const m of meshes) keep = keep.intersection(new Set(Object.keys(m.geometry.attributes)));
  keep.delete('uv1');
  return keep;
}

/** Visible plain meshes under `o`, not descending into `stops` (they move on their own). */
export function collect(o: THREE.Object3D, stops: ReadonlySet<THREE.Object3D>, out: THREE.Mesh[]): void {
  for (const c of o.children) {
    if (!c.visible || stops.has(c)) continue;
    if (bakeable(c)) out.push(c);
    collect(c, stops, out);
  }
}

/**
 * Replaces the visible static meshes under `root` with one merged mesh per (material, castShadow, receiveShadow),
 * added to `root` in its local space. Subtrees in `stops` are skipped (moving joints: bake each of them on its own).
 * Per-object culling is lost, so keep it to one area or one model. Materials that read `positionGeometry` now see
 * `root`-space positions. Returns the merged meshes.
 */
export function bakeStatic(root: THREE.Object3D, stops: ReadonlySet<THREE.Object3D> = new Set()): THREE.Mesh[] {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const found: THREE.Mesh[] = [];
  collect(root, stops, found);
  const key = (m: THREE.Mesh): string => `${(m.material as THREE.Material).uuid}|${m.castShadow}|${m.receiveShadow}`;
  const out: THREE.Mesh[] = [];
  for (const meshes of Map.groupBy(found, key).values()) {
    const keep = commonAttributes(meshes);
    const geos = meshes.map((m) => copyIn(m, new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), keep));
    out.push(merged(meshes[0] as THREE.Mesh, geos));
  }
  for (const m of found) m.removeFromParent();
  for (const m of out) root.add(m);
  return out;
}

function merged(like: THREE.Mesh, geos: THREE.BufferGeometry[]): THREE.Mesh {
  const geo = mergeGeometries(geos);
  if (!geo) throw new Error('bakeStatic: geometries could not be merged');
  for (const g of geos) g.dispose();
  const m = new THREE.Mesh(geo, like.material);
  m.castShadow = like.castShadow;
  m.receiveShadow = like.receiveShadow;
  return m;
}
