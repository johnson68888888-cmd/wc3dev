// The pieces the eclipsed god fights with, asked for anew each frame: crescents thrown by his sword, arcs of fire that
// leap out of the ground, and burning copies of the sword itself.
import { showInstances, uploadFirst } from '@wc3dev/render';
import { float } from 'three/tsl';
import * as T from 'three/webgpu';
import { calamityModel } from './files.ts';
import { arcInk, brandInk, crescentInk, sheathInk } from './sun-ink.ts';

type Way = readonly [number, number, number];
/** The sword's own measures, metres along +y: where its edge begins, and how far the fire reaches past its point. */
export const BRAND = { root: 2.9, tip: 10.5, fire: 15.5 } as const;

/** Awake his sword is as many times as thick and as long. */
export const BRANDED = [1.18, 1.32] as const;

class Pool {
  readonly mesh: T.InstancedMesh;
  private readonly run?: T.InstancedBufferAttribute;
  private n = 0;
  private readonly max: number;
  constructor(geo: T.BufferGeometry, ink: T.Material, max: number, runs: boolean) {
    this.max = max;
    if (runs) {
      this.run = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      geo.setAttribute('aRun', this.run);
    }
    this.mesh = new T.InstancedMesh(geo, ink, max);
    this.mesh.frustumCulled = false;
    showInstances(this.mesh, 0);
  }
  put(m: T.Matrix4, a = 0, b = 0, c = 0, d = 0): void {
    if (this.n >= this.max) return;
    m.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    this.run?.setXYZW(this.n, a, b, c, d);
    this.n++;
  }
  end(): void {
    showInstances(this.mesh, this.n);
    if (this.run) uploadFirst(this.run, this.n * 4);
    this.n = 0;
  }
}
/** Its edge an arc of 1 m radius whose foremost point is the origin, looking along +z; domed, so it is seen from the
 *  side too. */
function crescent(): T.BufferGeometry {
  const [along, across] = [48, 8];
  const geo = new T.PlaneGeometry(1, 1, along, across);
  const [at, uv] = [geo.getAttribute('position'), geo.getAttribute('uv')];
  for (let i = 0; i < at.count; i++) {
    const [u, v] = [uv.getX(i) * 2 - 1, uv.getY(i)];
    const turn = u * 1.25;
    const r = 1 - 0.46 * (1 - v) * (1 - u * u);
    at.setXYZ(i, Math.sin(turn) * r, 0.16 * (1 - v) * v * 4 * (1 - u * u), Math.cos(turn) * r - 1);
  }
  return geo;
}
/** A hull round the blade, flat like it, that runs out into a point. */
export function sheath(): T.BufferGeometry {
  const { root, fire } = BRAND;
  const geo = new T.CylinderGeometry(1, 1, 1, 24, 28, true);
  const at = geo.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const v = at.getY(i) + 0.5;
    const r = 1.2 * (0.4 + 0.65 * Math.min(1, v * 7)) * (1 - v ** 1.8) + 0.02;
    at.setXYZ(i, at.getX(i) * r, root + (fire - root) * v, at.getZ(i) * r * 0.7);
  }
  geo.computeVertexNormals();
  return geo;
}
export class SunFire {
  readonly group = new T.Group();
  private readonly crescents = new Pool(crescent(), crescentInk(), 24, true);
  private readonly arcs = new Pool(new T.TorusGeometry(1, 0.13, 12, 72, Math.PI), arcInk(), 16, true);
  private readonly swords: Pool;
  private readonly fires = new Pool(sheath(), sheathInk(float(0.8)), 12, false);
  private readonly m = new T.Matrix4();
  private readonly q = new T.Quaternion();
  private readonly roll = new T.Quaternion();
  private readonly at = new T.Vector3();
  private readonly size = new T.Vector3();
  private readonly way = new T.Vector3();

  constructor() {
    this.swords = new Pool(...swordOf(), 12, false);
    this.swords.mesh.castShadow = true;
    this.group.add(this.crescents.mesh, this.arcs.mesh, this.swords.mesh, this.fires.mesh);
    this.crescents.mesh.renderOrder = this.fires.mesh.renderOrder = 5;
  }
  /** One flying towards `yaw`, its foremost point at `p`, `wide` metres to each side and `deep` from front to back;
   *  `tilt` rolls it about its way. `left` 0..1 of its life, `heat` 0..1. */
  slash(p: Way, yaw: number, tilt: number, wide: number, deep: number, left: number, heat: number, seed: number): void {
    this.q
      .setFromAxisAngle(T.Object3D.DEFAULT_UP, yaw)
      .multiply(this.roll.setFromAxisAngle(this.way.set(0, 0, 1), tilt));
    this.m.compose(this.at.set(...p), this.q, this.size.set(wide, wide * 0.5, deep));
    this.crescents.put(this.m, left, heat, seed);
  }
  /** A leap from (x, y, z) along `yaw`, `span` metres long and `high`; it is there from `tail` to `head`, 0..1. */
  leap(p: Way, yaw: number, span: number, high: number, head: number, tail: number, heat: number, seed: number): void {
    if (head <= tail) return;
    const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
    // the ring runs from its +x end to its -x end
    this.q.setFromAxisAngle(T.Object3D.DEFAULT_UP, yaw + Math.PI / 2);
    this.at.set(p[0] + (dx * span) / 2, p[1], p[2] + (dz * span) / 2);
    this.m.compose(this.at, this.q, this.size.set(span / 2, high, span / 2));
    this.arcs.put(this.m, head, tail, heat, seed);
  }
  /** A burning sword whose point is at `tip`, lying along `way` from hilt to point, `scale` times his own. */
  sword(tip: Way, way: Way, spin: number, scale: number): void {
    const { q, roll, m } = this;
    this.way.set(...way).normalize();
    q.setFromUnitVectors(T.Object3D.DEFAULT_UP, this.way).multiply(roll.setFromAxisAngle(T.Object3D.DEFAULT_UP, spin));
    this.at.set(...tip).addScaledVector(this.way, -BRAND.tip * scale);
    m.compose(this.at, q, this.size.setScalar(scale));
    this.swords.put(m);
    this.fires.put(m);
  }
  /** One in a hand of his own size: `hand` is the bone that holds it. */
  held(hand: T.Matrix4, grown: number): void {
    const { m, size } = this;
    m.copy(hand);
    size.setFromMatrixScale(m);
    const [thick, long] = [grown * BRANDED[0], grown * BRANDED[1]];
    m.scale(size.set(thick / size.x, long / size.y, thick / size.z));
    this.swords.put(m);
    this.fires.put(m);
  }
  end(): void {
    for (const p of [this.crescents, this.arcs, this.swords, this.fires]) p.end();
  }
}
function swordOf(): [T.BufferGeometry, T.Material] {
  const { scene } = calamityModel('W03');
  scene.updateMatrixWorld(true);
  let found: T.Mesh | undefined;
  scene.traverse((o) => {
    if (o instanceof T.Mesh && o.layers.isEnabled(0)) found ??= o;
  });
  if (!found) throw Error('No sword');
  const geo = found.geometry.clone().applyMatrix4(found.matrixWorld);
  return [geo, brandInk(found.material as T.MeshStandardMaterial, float(1))];
}
