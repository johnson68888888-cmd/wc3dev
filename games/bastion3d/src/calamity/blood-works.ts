// The widow's own effect layers: blood as crystal, as liquid, as threads, as claw marks and on the ground; her solid
// pieces; and the court of red glass that falls on the crowd.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { CardPool } from '../fx/cards.ts';
import { Melt } from '../fx/melt.ts';
import { bloodGlass, type CourtDials, clawInk, courtGlass, gloomInk, spillInk, strandInk } from './blood-ink.ts';
import { BloodSolids, type Point } from './blood-solids.ts';
import { calamityModel } from './files.ts';
import { VEIN } from './ichor.ts';
import { floorY } from './lens.ts';
import { floorHeight } from './lens-ink.ts';
import { Obsidian } from './obsidian.ts';
import { crescent, RunPool } from './run-pool.ts';
import { slitInk } from './waltz-ink.ts';

/** Her court as the game has it, in metres: its floor and its topmost spire above the middle of the model. */
const COURT = { floor: -30.6, top: 0 };
/** What the court of glass is to the real one. */
const SMALL = 0.38;
/** One court of blood, whole. */
class RedCourt {
  readonly mesh: T.Object3D;
  private readonly dials: CourtDials = {
    made: uniform(0),
    gone: uniform(0),
    heat: uniform(0),
    span: uniform(new T.Vector2()),
  };
  /** Metres from its floor to its highest point. */
  readonly tall: number;

  /** Head over heels, spires first. */
  constructor() {
    this.mesh = calamityModel('B03').scene.clone(true);
    this.mesh.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o.material instanceof T.MeshStandardMaterial) o.material = courtGlass(o.material, this.dials);
      o.frustumCulled = false;
    });
    const box = new T.Box3().setFromObject(this.mesh);
    COURT.top = box.max.y;
    COURT.floor = box.min.y;
    this.tall = (box.max.y - box.min.y) * SMALL;
    this.mesh.scale.setScalar(SMALL);
    this.mesh.rotation.z = Math.PI;
    this.mesh.visible = false;
  }
  /** Its spires' points at height `tip` over (x, z). */
  put(x: number, tip: number, z: number, yaw: number, made: number, gone: number, heat: number): void {
    const { mesh, dials } = this;
    mesh.visible = made > 0.01 && gone < 0.99;
    mesh.position.set(x, tip + COURT.top * SMALL, z);
    mesh.rotation.y = yaw;
    dials.made.value = made;
    dials.gone.value = gone;
    dials.heat.value = heat;
    dials.span.value.set(tip, tip + this.tall);
  }
}
export class BloodWorks {
  readonly group = new T.Group();
  readonly glass = new Obsidian(bloodGlass());
  readonly blood: Melt;
  readonly hung = new RedCourt();
  readonly solid = new BloodSolids();
  private readonly claws = new RunPool(crescent(), clawInk(), 40, true);
  private readonly m = new T.Matrix4();
  private readonly q = new T.Quaternion();
  private readonly roll = new T.Quaternion();
  private readonly strands = new CardPool(strandInk(), 620, 6, false);
  private readonly spills = new CardPool(spillInk(), 48, 1, false);
  /** White lines on men. */
  readonly slits = new CardPool(slitInk(), 440, 7, false);
  private readonly glooms = new CardPool(gloomInk(), 4, 2, false);
  private readonly way = new T.Vector3();

  constructor(time: ConstructorParameters<typeof Melt>[0]) {
    this.blood = new Melt(time, 18, 560, VEIN, floorHeight);
    this.group.add(
      this.glass.group,
      this.blood.group,
      this.hung.mesh,
      this.solid.group,
      this.claws.mesh,
      this.strands.mesh,
      this.spills.mesh,
      this.glooms.mesh,
      this.slits.mesh,
    );
    this.claws.mesh.renderOrder = 5;
  }
  hide(): void {
    this.hung.mesh.visible = false;
  }
  end(): void {
    for (const p of [
      this.glass,
      this.blood,
      this.solid,
      this.claws,
      this.strands,
      this.spills,
      this.glooms,
      this.slits,
    ])
      p.end();
  }
  /** `lines` claw marks flying towards `yaw`, their foremost point at `p`, `wide` metres to each side and `deep` from
   *  front to back; `tilt` rolls them about their way. `left` 0..1 of their life. */
  claw(p: Point, yaw: number, tilt: number, wide: number, deep: number, left: number, seed: number, lines = 5): void {
    if (left <= 0) return;
    this.q
      .setFromAxisAngle(T.Object3D.DEFAULT_UP, yaw)
      .multiply(this.roll.setFromAxisAngle(this.way.set(0, 0, 1), tilt));
    this.m.compose(new T.Vector3(...p), this.q, new T.Vector3(wide, wide * 0.5, deep));
    this.claws.put(this.m, left, 1, seed % 97, lines);
  }
  /** A thread from a to b, `wide` metres at its thickest, `lit` 0..2. */
  strand(a: readonly number[], b: readonly number[], wide: number, seed: number, lit = 0): void {
    const { way } = this;
    const long = way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).length();
    if (long < 0.05) return;
    const mid = [0, 1, 2].map((k) => (a[k] + b[k]) / 2);
    this.strands.along(mid[0], mid[1], mid[2], wide, long * 1.04, way.divideScalar(long), seed % 997, lit);
  }
  /** A pool `r` metres wide, `u` 0..1 of its life. */
  spill(x: number, z: number, r: number, seed: number, u: number): void {
    if (u > 0 && u < 1) this.spills.lay(x, floorY(x, z) + 0.08, z, r * 2.3, seed, seed % 97, u);
  }
  gloom(x: number, z: number, r: number, dark: number): void {
    if (dark > 0.01) this.glooms.lay(x, floorY(x, z) + 0.12, z, r * 2.15, 0, 1, dark);
  }
}
