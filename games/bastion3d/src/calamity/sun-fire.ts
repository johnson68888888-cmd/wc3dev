// The pieces the eclipsed god fights with, asked for anew each frame: crescents thrown by his sword, arcs of fire that
// leap out of the ground, and burning copies of the sword itself.
import { float } from 'three/tsl';
import * as T from 'three/webgpu';
import { calamityModel } from './files.ts';
import { crescent, RunPool } from './run-pool.ts';
import { arcInk, crescentInk } from './sun-ink.ts';
import { BRAND, BRANDED, brandInk, sheath, sheathInk } from './sword-fire.ts';

type Way = readonly [number, number, number];
export class SunFire {
  readonly group = new T.Group();
  private readonly crescents = new RunPool(crescent(), crescentInk(), 24, true);
  private readonly arcs = new RunPool(new T.TorusGeometry(1, 0.13, 12, 72, Math.PI), arcInk(), 16, true);
  private readonly swords: RunPool;
  private readonly fires = new RunPool(sheath(), sheathInk(float(0.8)), 12, false);
  private readonly m = new T.Matrix4();
  private readonly q = new T.Quaternion();
  private readonly roll = new T.Quaternion();
  private readonly at = new T.Vector3();
  private readonly size = new T.Vector3();
  private readonly way = new T.Vector3();

  constructor() {
    this.swords = new RunPool(...swordOf(), 12, false);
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
