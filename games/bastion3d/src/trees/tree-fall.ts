// Felled trees in the view: hides the standing instance and tips a copy over about its base (FELL), with dust at the
// base and where the top lands. Geometry and materials come from trees.ts (`createFall`).
import { hideInstance, type InstanceCells, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { EVENT_FX } from '../data/event-fx.ts';
import { FELL } from '../data/zombies.ts';
import { treeBurnt } from '../fire/tree-fire-view.ts';
import { play } from '../fx/fx-play.ts';
import { scene } from '../render/render.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';

/** A standing tree of the map: the cell lists drawing it (and its index in each), and what the fall copy needs. */
export interface Standing {
  cells: InstanceCells[];
  id: number;
  x: number;
  z: number;
  /** index into the kinds given to `createFall` */
  kind: number;
  s: number;
  rot: number;
  tint: THREE.Color | null;
}
/** Standing trees by grid cell; refilled with the forest of each map. */
export const standing = new Map<number, Standing>();
/** Felled trees whose instance is hidden, by cell: tree-regrow-view.ts gives it back as the tree regrows. */
export const stumps = new Map<number, Standing>();

interface Falling {
  kind: number;
  x: number;
  y: number;
  z: number;
  s: number;
  rot: number;
  tint: THREE.Color | null;
  dx: number;
  dz: number;
  t: number;
}
/** One kind = the meshes of one tree shape; `tinted` parts take the tree's colour. */
export interface FallPart {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  tinted: boolean;
}
const kinds: THREE.InstancedMesh[][] = [];
const falling: Falling[] = [];
const A = new THREE.Matrix4();
const B = new THREE.Matrix4();
const axis = new THREE.Vector3();
const white = new THREE.Color(1, 1, 1);
const used: number[] = [];

/** Makes the fall meshes (in the scene, empty until a tree falls; warmUp compiles them). */
export function createFall(shapes: readonly (readonly FallPart[])[]): void {
  for (const parts of shapes) {
    used.push(0);
    kinds.push(
      parts.map((p) => {
        const m = new THREE.InstancedMesh(p.geo, p.mat, FELL.max);
        if (p.tinted) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(FELL.max * 3), 3);
        m.receiveShadow = true;
        m.frustumCulled = false;
        showInstances(m, 0);
        scene.add(m);
        return m;
      }),
    );
  }
}

/** Forgets the standing trees and the falls in progress (new map). */
export function fallReset(): void {
  standing.clear();
  stumps.clear();
  falling.length = 0;
  drawFalls();
}

/** The tree on grid cell c was felled in the sim: hide it and start its fall. */
export function treeFelled(c: number, yaw: number): void {
  treeBurnt(c);
  const t = standing.get(c);
  if (!t) return;
  standing.delete(c);
  stumps.set(c, t);
  for (const cl of t.cells) hideInstance(cl, t.id);
  const x = cellX(c);
  const z = cellZ(c);
  play(EVENT_FX.treeFell, x, 0, z);
  if (falling.length >= FELL.max) land(falling.shift() as Falling);
  const dx = Math.cos(yaw);
  const dz = Math.sin(yaw);
  falling.push({ kind: t.kind, x, y: groundY(x, z), z, s: t.s, rot: t.rot, tint: t.tint, dx, dz, t: 0 });
  drawFalls();
}

function land(f: Falling): void {
  const r = FELL.reach * f.s;
  play(EVENT_FX.treeLand, f.x + f.dx * r, 0, f.z + f.dz * r);
}

/** Per frame: advances the falls by dt game seconds. */
export function fallStep(dt: number): void {
  if (!falling.length) return;
  let n = 0;
  for (let i = 0; i < falling.length; i++) {
    const f = falling[i];
    f.t += dt;
    if (f.t >= FELL.dur) land(f);
    else falling[n++] = f;
  }
  falling.length = n;
  drawFalls();
}

function drawFalls(): void {
  used.fill(0);
  for (const f of falling) {
    const k = kinds[f.kind];
    const i = used[f.kind]++;
    const u = Math.min(1, f.t / FELL.dur) ** FELL.ease;
    // yaw and scale, then tip toward (dx, dz) by up to 90 degrees about the base, then move to the ground
    A.makeRotationY(f.rot).scale(axis.set(f.s, f.s, f.s));
    B.makeRotationAxis(axis.set(f.dz, 0, -f.dx), u * (Math.PI / 2))
      .multiply(A)
      .setPosition(f.x, f.y, f.z);
    for (const m of k) {
      B.toArray(m.instanceMatrix.array, i * 16);
      m.instanceColor?.setXYZ(i, (f.tint ?? white).r, (f.tint ?? white).g, (f.tint ?? white).b);
    }
  }
  for (let j = 0; j < kinds.length; j++) for (const m of kinds[j]) showInstances(m, used[j]);
}
