// Scene helpers for boss-style rigs: meshes and joints placed on a parent, spikes and cones.
import * as THREE from 'three/webgpu';
import { spikeGeo } from './tube.ts';
import type { Mat, Scale, Vec3 } from './types.ts';

const UP = new THREE.Vector3(0, 1, 0);

export function add(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: Mat,
  p: Vec3 = [0, 0, 0],
  r: Vec3 = [0, 0, 0],
  s: Scale = 1,
  shadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  m.rotation.set(...r);
  if (typeof s === 'number') m.scale.setScalar(s);
  else m.scale.set(...s);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function joint(
  parent: THREE.Object3D | null,
  p: Vec3 = [0, 0, 0],
  order: THREE.EulerOrder = 'XYZ',
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(...p);
  g.rotation.order = order;
  if (parent) parent.add(g);
  return g;
}

/** Spike at `pos` pointing along `dir`. */
export function spike(
  parent: THREE.Object3D,
  pos: Vec3,
  dir: THREE.Vector3,
  len: number,
  r: number,
  mat: Mat,
  bend?: number,
): THREE.Mesh {
  const m = add(parent, spikeGeo(len, r, bend), mat, pos);
  m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  return m;
}

/** Cone standing on `pos` (or hanging from it when `down`). */
export function cone(
  parent: THREE.Object3D,
  pos: Vec3,
  h: number,
  r: number,
  mat: Mat,
  down = false,
  seg = 10,
): THREE.Mesh {
  const g = new THREE.ConeGeometry(r, h, seg, 3);
  g.translate(0, h / 2, 0);
  const m = add(parent, g, mat, pos);
  if (down) m.rotation.x = Math.PI;
  return m;
}
