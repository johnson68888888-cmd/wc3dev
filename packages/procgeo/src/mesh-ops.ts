// Geometry ops for merged models and crowds: transformed copies, merging, crowd tags, two-sided shells, tri counts.

import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { smoothNormals } from './normals.ts';
import type { Rgb, Scale, Vec3 } from './types.ts';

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

/** Crowd / static instancing tags: vertex colour, rig part id, skin flag (other attributes dropped). */
export function tag(geo: THREE.BufferGeometry, part: number, color: Rgb, skin = 0): THREE.BufferGeometry {
  const src = indexed(geo);
  // only position / normal / index / groups are copied: cloning every attribute just to delete most of them is waste
  const g = new THREE.BufferGeometry();
  if (src.index) g.setIndex(src.index.clone());
  g.setAttribute('position', attr(src, 'position').clone());
  if (src.attributes.normal) g.setAttribute('normal', attr(src, 'normal').clone());
  for (const gr of src.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  if (!g.attributes.normal) smoothNormals(g);
  const n = attr(g, 'position').count;
  const col = new Float32Array(n * 3);
  const [r, gg, b] = color;
  for (let i = 0; i < n * 3; i += 3) {
    col[i] = r;
    col[i + 1] = gg;
    col[i + 2] = b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
  g.setAttribute('aSkin', new THREE.BufferAttribute(new Float32Array(n).fill(skin), 1));
  return g;
}

/**
 * Colour and skin flag per vertex from fn(x, y, z) -> [r, g, b, skin?] (one limb with painted-on boundaries).
 * The returned tuple is consumed immediately, so fn may return the same scratch array every call.
 */
export function tagBy(
  geo: THREE.BufferGeometry,
  part: number,
  fn: (x: number, y: number, z: number) => readonly [number, number, number, number?],
): THREE.BufferGeometry {
  const g = tag(geo, part, [1, 1, 1], 0);
  const p = attr(g, 'position');
  const col = attr(g, 'color').array;
  const sk = attr(g, 'aSkin').array;
  for (let i = 0; i < p.count; i++) {
    const c = fn(p.getX(i), p.getY(i), p.getZ(i));
    col[i * 3] = c[0];
    col[i * 3 + 1] = c[1];
    col[i * 3 + 2] = c[2];
    sk[i] = c[3] ?? 0;
  }
  return g;
}

/**
 * The geometry plus a copy with flipped winding pushed inward along the normals: thin open shells (skirts,
 * sleeves, cloth) become visible from both sides with FrontSide materials.
 */
export function twoSided(geo: THREE.BufferGeometry, inset = 0.008): THREE.BufferGeometry {
  const g = indexed(geo).clone();
  if (!g.attributes.normal) smoothNormals(g);
  const b = g.clone();
  const p = attr(b, 'position');
  const n = attr(b, 'normal');
  for (let i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) - n.getX(i) * inset, p.getY(i) - n.getY(i) * inset, p.getZ(i) - n.getZ(i) * inset);
    n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  }
  const ix = (b.index as THREE.BufferAttribute).array;
  for (let i = 0; i < ix.length; i += 3) {
    const t = ix[i + 1];
    ix[i + 1] = ix[i + 2];
    ix[i + 2] = t;
  }
  return mergeGeometries([g, b]);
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
