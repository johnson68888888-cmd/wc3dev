// The pieces of night as meshes. An effect asks for one each frame it needs it; what nobody asked for is gone.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { lensInk, nightFloor, sunInk, vec4Dial } from './cosmos-ink.ts';
import { chasmFloor, glassFloor, pitFloor } from './scar-ink.ts';

/** A sheet of ground of its own, with two dials. */
class Sheet {
  readonly at = vec4Dial();
  readonly life = vec4Dial();
  readonly corner = uniform(new T.Vector2());
  readonly mesh: T.Mesh;

  constructor(
    make: (at: Sheet['at'], life: Sheet['at'], corner: Sheet['corner'], time: T.Node<'float'>) => T.Mesh,
    time: T.Node<'float'>,
  ) {
    this.mesh = make(this.at, this.life, this.corner, time);
  }
  lay(x: number, z: number, c: number, d: number, life: readonly [number, number, number]): T.Mesh {
    this.at.value.set(x, z, c, d);
    this.life.value.set(...life, 0);
    this.corner.value.set(Math.round(x), Math.round(z));
    return this.mesh;
  }
}
export class Cosmos {
  readonly group = new T.Group();
  private readonly floor: Sheet;
  private readonly rift: Sheet;
  private readonly burnt: Sheet;
  private readonly hole: Sheet;
  private readonly press = vec4Dial();
  private readonly fire = vec4Dial();
  private readonly lens: T.Mesh;
  private readonly star: T.Mesh;
  private readonly all: T.Mesh[];
  private readonly asked = new Set<T.Mesh>();

  constructor(time: T.Node<'float'>) {
    this.floor = new Sheet(nightFloor, time);
    this.rift = new Sheet(chasmFloor, time);
    this.burnt = new Sheet(glassFloor, time);
    this.hole = new Sheet(pitFloor, time);
    this.lens = new T.Mesh(new T.SphereGeometry(1, 48, 32), lensInk(this.press));
    this.lens.renderOrder = 9;
    this.star = new T.Mesh(new T.SphereGeometry(1, 48, 32), sunInk(this.fire));
    this.star.renderOrder = 8;
    this.all = [this.floor.mesh, this.burnt.mesh, this.rift.mesh, this.hole.mesh, this.lens, this.star];
    this.group.add(...this.all);
  }
  /** Night over the ground: `r` metres round (x, z), `dark` 0..1, stars, their swirl, light of the rim. */
  night(x: number, z: number, r: number, dark: number, star = 1, swirl = 0, rim = 1): void {
    this.asked.add(this.floor.lay(x, z, r, Math.min(1, dark), [star, swirl, rim]));
  }
  /** The ground split along `yaw`, its middle at (x, z): `half` metres to each side; `heat` of its lips. */
  chasm(x: number, z: number, yaw: number, long: number, half: number, heat: number, crossed: boolean): void {
    if (half > 0.02) this.asked.add(this.rift.lay(x, z, yaw, long, [half, heat, crossed ? 1 : 0]));
  }
  /** Ground burnt to glass; `heat` 1 is white, 0 cold; `on` 0..1 of it still there. */
  glass(x: number, z: number, r: number, heat: number, on: number): void {
    if (on > 0.01) this.asked.add(this.burnt.lay(x, z, r, heat, [on, 0, 0]));
  }
  /** A pit `deep` metres down; light of its rim and from below. */
  pit(x: number, z: number, r: number, deep: number, rim: number, below: number): void {
    if (deep > 0.05) this.asked.add(this.hole.lay(x, z, r, deep, [rim, below, 0]));
  }
  /** A lens `r` metres across its half at (x, y, z). */
  heavy(x: number, y: number, z: number, r: number, weight: number, t: number, heat: number): void {
    if (r < 0.05) return;
    this.asked.add(this.lens);
    this.lens.position.set(x, y, z);
    this.lens.scale.setScalar(r);
    this.press.value.set(weight, t, heat, 0);
  }
  /** The little sun; `gone` 0..1 thins it to a shell and to nothing. */
  sun(x: number, y: number, z: number, r: number, t: number, heat: number, gone = 0): void {
    if (r < 0.03 || gone >= 1) return;
    this.asked.add(this.star);
    this.star.position.set(x, y, z);
    this.star.scale.setScalar(r);
    this.fire.value.set(t, heat, gone, 0);
  }
  /** Rolls it: `turn` radians forward along `yaw`, `whirl` 0..1 how far its skin is drawn into bands. */
  roll(yaw: number, turn: number, whirl: number): void {
    this.star.rotation.set(turn, yaw, 0, 'YXZ');
    this.fire.value.w = whirl;
  }
  end(): void {
    for (const m of this.all) m.visible = this.asked.has(m);
    this.asked.clear();
  }
}
