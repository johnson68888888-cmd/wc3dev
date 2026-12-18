// Wall segments: shared palisade / stone geometry and one instanced mesh per type; rebuilt after a load / map change /
// upgrade, else only touched walls are rewritten, added or dropped.

import { rng } from '@wc3dev/core';
import { stakeGeo } from '@wc3dev/kit';
import { beamGeo, merge, roughBox, xf } from '@wc3dev/procgeo';
import { ModelInstances, type ModelSlot, SHADOW_LAYER, setInstance, showInstances, uploadItem } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { M } from '../render/materials.ts';
import { scene } from '../render/render.ts';
import { gBld, LAYOUT, N, WALL_TOUCHED } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { studyModels } from './building-glb.ts';
import { BLD, type Building } from './buildings.ts';
import { wornWall } from './wall-damage.ts';

const WALL_MAX = 2000;
/** Depth an unbuilt segment sinks, m (rises with construction progress). */
const SINK = 1.6;
type WallKey = 'wall' | 'swall';
const WALL_KEYS: WallKey[] = ['wall', 'swall'];
export const wallGeos: Record<WallKey, THREE.BufferGeometry> = {
  wall: (() => {
    // palisade: five sharpened stakes, two crossing rails
    const R = rng(4);
    const L: THREE.BufferGeometry[] = [];
    for (const [x, z] of [
      [-0.27, -0.27],
      [0.27, -0.27],
      [-0.27, 0.27],
      [0.27, 0.27],
      [0, 0],
    ])
      L.push(
        xf(
          stakeGeo(1.45 + 0.35 * R(), 0.15 + 0.05 * R(), R() * 6, 0.32),
          [x + (R() - 0.5) * 0.06, 0, z + (R() - 0.5) * 0.06],
          [(R() - 0.5) * 0.08, 0, (R() - 0.5) * 0.08],
        ),
      );
    for (const y of [0.55, 1.2]) {
      L.push(beamGeo([-0.51, y, 0.02], [0.51, y, 0.02], 0.08, 0.1, 0));
      L.push(beamGeo([0.02, y + 0.1, -0.51], [0.02, y + 0.1, 0.51], 0.08, 0.1, 0));
    }
    return merge(L);
  })(),
  swall: (() => {
    // three courses of interlocking rough blocks + two merlons
    const R = rng(8);
    const L: THREE.BufferGeometry[] = [];
    const h = 0.5;
    for (let r = 0; r < 3; r++)
      for (const o of [-0.25, 0.25]) {
        const along = r % 2 === 0;
        const p: [number, number, number] = along ? [0, r * h + h / 2, o] : [o, r * h + h / 2, 0];
        L.push(
          xf(roughBox(along ? 1.0 : 0.48, h - 0.025, along ? 0.48 : 1.0, 0.03, 2, R() * 50), p, [
            0,
            (R() - 0.5) * 0.04,
            0,
          ]),
        );
      }
    L.push(
      xf(roughBox(0.45, 0.4, 0.45, 0.03, 2, 5), [-0.24, 1.7, -0.24]),
      xf(roughBox(0.45, 0.4, 0.45, 0.03, 2, 8), [0.25, 1.7, 0.24]),
    );
    return merge(L);
  })(),
};
export const WALL_MAT: Record<WallKey, THREE.Material> = { wall: M.bark, swall: M.rock };
/** Shadow stand-ins: a box per wall type (12 triangles instead of the stakes / blocks). */
const wallProxyGeos: Record<WallKey, THREE.BufferGeometry> = {
  wall: new THREE.BoxGeometry(0.64, 1.7, 0.64).translate(0, 0.85, 0),
  swall: new THREE.BoxGeometry(1, 1.9, 1).translate(0, 0.95, 0),
};
const proxyMat = new THREE.MeshBasicNodeMaterial();
export const wallMeshes = {} as Record<WallKey, THREE.InstancedMesh>;
const wallProxies = {} as Record<WallKey, THREE.InstancedMesh>;
for (const key of WALL_KEYS) {
  const part = studyModels.get(key)?.[0];
  if (part) {
    wallGeos[key] = part.geo;
    WALL_MAT[key] = part.mat;
    wallProxyGeos[key] = new THREE.BoxGeometry(1, 0.9, key === 'wall' ? 0.22 : 0.37).translate(0, 0.45, 0);
  }
  const im = new THREE.InstancedMesh(wallGeos[key], wornWall(WALL_MAT[key]), WALL_MAX);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WALL_MAX * 3).fill(1), 3);
  im.receiveShadow = true;
  showInstances(im, 0);
  scene.add(im);
  wallMeshes[key] = im;
  // shadow-only copy on SHADOW_LAYER sharing the instance matrices
  const px = new THREE.InstancedMesh(wallProxyGeos[key], proxyMat, WALL_MAX);
  px.instanceMatrix = im.instanceMatrix;
  px.castShadow = true;
  px.layers.set(SHADOW_LAYER);
  showInstances(px, 0);
  scene.add(px);
  wallProxies[key] = px;
}
/**
 * Instance row of each wall by building id (-1: none), and the building in each row of a type; wallsRebuild fills them.
 */
let rowOf = new Int32Array(256);
const rowBld: Record<WallKey, Int32Array> = { wall: new Int32Array(WALL_MAX), swall: new Int32Array(WALL_MAX) };
const seen = { ver: -1, mapVer: -1, touched: 0 };
const grow = new THREE.Sphere();

// A crossing reuses the vertical wall mesh, shortened to the connected half for a corner or T.
const joints = new ModelInstances(
  new Map(WALL_KEYS.map((key) => [key, studyModels.get(key) ?? []] as const).filter(([, p]) => p.length)),
  { shadowLayer: SHADOW_LAYER },
);
scene.add(joints.group);
const slots = new Map<Building, ModelSlot>();
const joint = new THREE.Matrix4();
function clearJoint(b: Building): void {
  const slot = slots.get(b);
  if (slot === undefined) return;
  joints.remove(slot);
  slots.delete(b);
}
function neighbour(c: number): Building | undefined {
  const b = BLD[gBld[c]];
  return b?.alive && b.def.wall ? b : undefined;
}
function wallAngle(b: Building, y: number): number {
  const c = b.cells[0];
  const along = (c % N > 0 && neighbour(c - 1)) || (c % N < N - 1 && neighbour(c + 1));
  const up = neighbour(c - N);
  const down = neighbour(c + N);
  if (!along || !(up || down)) {
    clearJoint(b);
    return up || down ? Math.PI / 2 : 0;
  }
  const slot = slots.get(b) ?? joints.add(b.def.key);
  slots.set(b, slot);
  const offset = up && down ? 0 : up ? -0.2 : 0.2;
  joint.makeRotationY(Math.PI / 2);
  joint.elements[2] *= offset === 0 ? 1 : 0.6;
  joints.set(slot, joint.setPosition(b.x, y, b.z + offset));
  return 0;
}

/**
 * Writes wall b's instance i on the ground height at (b.x, b.z): sinks an unfinished segment, darkens a damaged one.
 */
function wallSet(im: THREE.InstancedMesh, i: number, b: Building): void {
  const prog = b.done ? 1 : b.prog;
  const f = b.done ? b.hp / b.mhp : 1;
  const lost = f < 0.35 ? 0.23 : f < 0.65 ? 0.072 : 0;
  const y = groundY(b.x, b.z) - (1 - prog) * SINK - lost;
  setInstance(im, i, b.x, y, b.z, studyModels.size ? wallAngle(b, y) : ((b.cells[0] % 4) * Math.PI) / 2);
  const dk = (0.45 + 0.55 * f) * (studyModels.size ? 1 : b.def.key === 'wall' ? 1.7 : 1.1);
  im.instanceColor?.setXYZ(i, dk, dk * (0.9 + 0.1 * f), dk * (0.85 + 0.15 * f));
}
function wallShow(im: THREE.InstancedMesh, n: number): void {
  showInstances(im, n);
  im.computeBoundingSphere();
  if (im.boundingSphere && im.boundingSphere.radius >= 0) im.boundingSphere.radius += SINK;
}
/** Re-places every wall instance; culling bounds cover the segments raised to full height too. */
function wallsRebuild(): void {
  const cnt: Record<WallKey, number> = { wall: 0, swall: 0 };
  if (rowOf.length < BLD.length) rowOf = new Int32Array(BLD.length * 2);
  rowOf.fill(-1);
  for (const b of slots.keys()) clearJoint(b);
  for (const b of BLD) {
    if (!b.alive || !b.def.wall || b.def.key === 'gate') continue;
    const key = b.def.key as WallKey;
    const i = cnt[key]++;
    rowOf[b.id] = i;
    rowBld[key][i] = b.id;
    wallSet(wallMeshes[key], i, b);
  }
  for (const key of WALL_KEYS) {
    wallShow(wallMeshes[key], cnt[key]);
    wallShow(wallProxies[key], cnt[key]);
  }
}
/** Sets the drawn count without re-uploading rows (a shrunk bounding sphere stays valid until the next rebuild). */
function wallCount(key: WallKey, n: number): void {
  wallMeshes[key].count = wallProxies[key].count = n;
  wallMeshes[key].visible = wallProxies[key].visible = n > 0;
}
/** Widens the culling sphere of `m` to cover a segment at (x, z) on its ground elevation. */
function wallGrow(m: THREE.InstancedMesh, x: number, z: number): void {
  const g = m.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const gs = g.boundingSphere as THREE.Sphere;
  grow.center.set(x + gs.center.x, groundY(x, z) + gs.center.y, z + gs.center.z);
  grow.radius = gs.radius + SINK + Math.hypot(gs.center.x, gs.center.z);
  if (m.boundingSphere) m.boundingSphere.union(grow);
  else m.boundingSphere = grow.clone();
}
/** A new wall takes the next row. */
function wallAdd(b: Building): void {
  const key = b.def.key as WallKey;
  const im = wallMeshes[key];
  const i = im.count;
  if (i >= WALL_MAX) return;
  if (b.id >= rowOf.length) {
    const old = rowOf;
    rowOf = new Int32Array(Math.max(BLD.length, b.id + 1) * 2).fill(-1);
    rowOf.set(old);
  }
  rowOf[b.id] = i;
  rowBld[key][i] = b.id;
  wallSet(im, i, b);
  uploadItem(im.instanceMatrix, i);
  if (im.instanceColor) uploadItem(im.instanceColor, i);
  wallCount(key, i + 1);
  wallGrow(im, b.x, b.z);
  wallGrow(wallProxies[key], b.x, b.z);
}
/** A gone wall's row takes the last row's wall. */
function wallDrop(b: Building): void {
  const key = b.def.key as WallKey;
  const im = wallMeshes[key];
  const i = rowOf[b.id];
  const last = im.count - 1;
  rowOf[b.id] = -1;
  clearJoint(b);
  if (i !== last) {
    const o = BLD[rowBld[key][last]];
    rowOf[o.id] = i;
    rowBld[key][i] = o.id;
    wallSet(im, i, o);
    uploadItem(im.instanceMatrix, i);
    if (im.instanceColor) uploadItem(im.instanceColor, i);
  }
  wallCount(key, last);
}
/** Only existing adjacent walls need a new direction after a structural edit. */
function refreshNeighbour(c: number): void {
  const b = neighbour(c);
  if (b && rowOf[b.id] >= 0) wallSync(b);
}
function refreshConnections(c: number): void {
  if (c % N > 0) refreshNeighbour(c - 1);
  if (c % N < N - 1) refreshNeighbour(c + 1);
  refreshNeighbour(c - N);
  refreshNeighbour(c + N);
}
function wallSync(b: Building): void {
  const i = b.id < rowOf.length ? rowOf[b.id] : -1;
  const added = b.alive && i < 0;
  const removed = !b.alive && i >= 0;
  if (studyModels.size && (added || removed)) refreshConnections(b.cells[0]);
  if (!b.alive) {
    if (i >= 0) wallDrop(b);
  } else if (i < 0) wallAdd(b);
  else {
    const im = wallMeshes[b.def.key as WallKey];
    wallSet(im, i, b);
    uploadItem(im.instanceMatrix, i); // shared with the shadow proxy
    if (im.instanceColor) uploadItem(im.instanceColor, i);
  }
}
/** Per display frame: a full rebuild when the walls were replaced wholesale (load, map, upgrade), else the touched
 *  walls one at a time. */
export function wallsView(): void {
  const t = WALL_TOUCHED;
  if (seen.ver !== LAYOUT.wallVer || seen.mapVer !== LAYOUT.mapVer || t.n - seen.touched > t.ids.length) {
    seen.ver = LAYOUT.wallVer;
    seen.mapVer = LAYOUT.mapVer;
    seen.touched = t.n;
    wallsRebuild();
    joints.update();
    return;
  }
  for (; seen.touched < t.n; seen.touched++) {
    const b = BLD[t.ids[seen.touched % t.ids.length]];
    if (b?.def.wall && b.def.key !== 'gate') wallSync(b);
  }
  joints.update();
}
