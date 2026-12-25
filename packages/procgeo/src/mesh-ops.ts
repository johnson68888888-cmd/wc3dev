// Geometry ops for merged models and crowds: transformed copies, merging, tri counts.

import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { smoothNormals } from './normals.ts';
import type { Scale, Vec3 } from './types.ts';

const indexed = (g: THREE.BufferGeometry): THREE.BufferGeometry => (g.index ? g : mergeVertices(g));
const attr = (g: THREE.BufferGeometry, name: string): THREE.BufferAttribute =>
  g.getAttribute(name) as THREE.BufferAttribute;

/**
 * Copy of geo's index, groups and attributes but uv / uv1. clone() would first build a default shape for a
 * parametric geometry (BoxGeometry, ...) and copy the uv only to drop it.
 */
function bare(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  if (geo.index) g.setIndex(geo.index.clone());
  for (const [k, a] of Object.entries(geo.attributes)) if (k !== 'uv' && k !== 'uv1') g.setAttribute(k, a.clone());
  for (const gr of geo.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  return g;
}

/** Transformed copy (drops uv) for merging static models. */
export function xf(
  geo: THREE.BufferGeometry,
  p: Vec3 = [0, 0, 0],
  r: Vec3 = [0, 0, 0],
  s: Scale = 1,
): THREE.BufferGeometry {
  const g = geo.index ? bare(geo) : mergeVertices(geo);
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (g.attributes.uv1) g.deleteAttribute('uv1');
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
    typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
  );
  g.applyMatrix4(m);
  if (!g.attributes.normal) smoothNormals(g);
  return g;
}

/**
 * An InstancedBufferGeometry with a copy of geo's attributes, index and groups, drawing `count` instances (set
 * `instanceCount` as instances are added; a plain copy would leave it undefined).
 */
export function instancedGeo(geo: THREE.BufferGeometry, count = 0): THREE.InstancedBufferGeometry {
  // copy() is typed for its own class but reads only the BufferGeometry part and instanceCount
  const g = new THREE.InstancedBufferGeometry().copy(geo as THREE.InstancedBufferGeometry);
  g.instanceCount = count;
  return g;
}

/** One geometry from many (indexed, uv dropped; indexed inputs lose their uv in place). */
export function merge(geos: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(
    geos.map((g) => {
      const c = indexed(g);
      if (c.attributes.uv) c.deleteAttribute('uv');
      return c;
    }),
  );
}

/** Triangles of a geometry, or of every mesh under an object (an InstancedMesh counts each drawn instance). */
export function triCount(o: THREE.Object3D | THREE.BufferGeometry): number {
  if (o instanceof THREE.BufferGeometry) return (o.index ?? attr(o, 'position')).count / 3;
  let n = 0;
  o.traverse((m) => {
    if (m instanceof THREE.InstancedMesh) n += triCount(m.geometry) * m.count;
    else if (m instanceof THREE.Mesh) n += triCount(m.geometry);
  });
  return n;
}
