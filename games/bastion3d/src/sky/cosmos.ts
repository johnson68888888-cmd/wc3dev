// The three pieces of night as meshes. An effect asks for one each frame it needs it; what nobody asked for is gone.

import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { TEAR } from '../data/sky-boss.ts';
import { lensInk, nightFloor, tearInk, vec4Dial } from './cosmos-ink.ts';

/** Height of the strip the wound opens in (m). */
const TALL = 7;

/** A standing strip on the arc before him, from his left to his right. */
function arcStrip(): T.BufferGeometry {
  const g = new T.PlaneGeometry(1, 1, 72, 6);
  const [at, map] = [g.attributes.position, g.attributes.uv];
  for (let i = 0; i < at.count; i++) {
    const a = TEAR.half * (1 - 2 * map.getX(i));
    at.setXYZ(i, Math.sin(a) * TEAR.r, (map.getY(i) - 0.5) * TALL, Math.cos(a) * TEAR.r);
  }
  g.computeVertexNormals();
  return g;
}
export class Cosmos {
  readonly group = new T.Group();
  private readonly at = vec4Dial();
  private readonly mood = vec4Dial();
  private readonly press = vec4Dial();
  private readonly wound = vec4Dial();
  private readonly corner = uniform(new T.Vector2());
  private readonly floor: T.Mesh;
  private readonly lens: T.Mesh;
  private readonly tear: T.Mesh;
  private readonly asked = new Set<T.Mesh>();

  constructor(time: T.Node<'float'>) {
    this.floor = nightFloor(this.at, this.mood, this.corner, time);
    this.lens = new T.Mesh(new T.SphereGeometry(1, 48, 32), lensInk(this.press));
    this.lens.renderOrder = 9;
    this.tear = new T.Mesh(arcStrip(), tearInk(this.wound, time));
    this.tear.renderOrder = 7;
    this.tear.frustumCulled = false;
    this.group.add(this.floor, this.lens, this.tear);
  }
  /** Night over the ground: `r` metres round (x, z), `dark` 0..1, stars, their swirl, light of the rim. */
  night(x: number, z: number, r: number, dark: number, star = 1, swirl = 0, rim = 1): void {
    this.asked.add(this.floor);
    this.at.value.set(x, z, r, Math.min(1, dark));
    this.mood.value.set(star, swirl, rim, 0);
    this.corner.value.set(Math.round(x), Math.round(z));
  }
  /** A lens `r` metres across its half at (x, y, z). */
  heavy(x: number, y: number, z: number, r: number, weight: number, t: number, heat: number): void {
    if (r < 0.05) return;
    this.asked.add(this.lens);
    this.lens.position.set(x, y, z);
    this.lens.scale.setScalar(r);
    this.press.value.set(weight, t, heat, 0);
  }
  /** The wound round (x, z), `run` 0..1 of its way open and `wide` 0..1 gaping, its middle `y` up. */
  open(x: number, y: number, z: number, yaw: number, run: number, wide: number, heat: number): void {
    this.asked.add(this.tear);
    this.tear.position.set(x, y, z);
    this.tear.rotation.y = yaw;
    this.wound.value.set(run, wide, heat, 0);
  }
  end(): void {
    for (const m of [this.floor, this.lens, this.tear]) m.visible = this.asked.has(m);
    this.asked.clear();
  }
}
