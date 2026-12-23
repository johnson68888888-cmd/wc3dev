// The widow's own effect layers: blood as crystal, as liquid, as threads and on the ground; her bats; and the two
// courts of red glass that close on the crowd.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { CardPool } from '../fx/cards.ts';
import { Melt } from '../fx/melt.ts';
import { batInk, bloodGlass, type CourtDials, courtGlass, gloomInk, spillInk, strandInk } from './blood-ink.ts';
import { BloodVeil } from './blood-veil.ts';
import { calamityModel } from './files.ts';
import { VEIN } from './ichor.ts';
import { floorY } from './lens.ts';
import { floorHeight } from './lens-ink.ts';
import { Obsidian } from './obsidian.ts';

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
  private readonly down: boolean;

  /** `down`: head over heels, spires first. */
  constructor(down: boolean) {
    this.down = down;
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
    if (down) this.mesh.rotation.z = Math.PI;
    this.mesh.visible = false;
  }
  /** Its spires' points at height `tip` over (x, z). */
  put(x: number, tip: number, z: number, yaw: number, made: number, gone: number, heat: number): void {
    const { mesh, dials, down } = this;
    mesh.visible = made > 0.01 && gone < 0.99;
    mesh.position.set(x, down ? tip + COURT.top * SMALL : tip - COURT.top * SMALL, z);
    mesh.rotation.y = yaw;
    dials.made.value = made;
    dials.gone.value = gone;
    dials.heat.value = heat;
    dials.span.value.set(tip, down ? tip + this.tall : tip - this.tall);
  }
}
export class BloodWorks {
  readonly group = new T.Group();
  readonly glass = new Obsidian(bloodGlass());
  readonly blood: Melt;
  readonly hung = new RedCourt(true);
  readonly risen = new RedCourt(false);
  readonly veil = new BloodVeil();
  private readonly bats = new CardPool(batInk(), 260, 5, false);
  private readonly strands = new CardPool(strandInk(), 620, 6, false);
  private readonly spills = new CardPool(spillInk(), 48, 1, false);
  private readonly glooms = new CardPool(gloomInk(), 4, 2, false);
  private readonly way = new T.Vector3();

  constructor(time: ConstructorParameters<typeof Melt>[0]) {
    this.blood = new Melt(time, 18, 560, VEIN, floorHeight);
    this.group.add(
      this.glass.group,
      this.blood.group,
      this.hung.mesh,
      this.risen.mesh,
      this.veil.mesh,
      this.bats.mesh,
      this.strands.mesh,
      this.spills.mesh,
      this.glooms.mesh,
    );
  }
  hide(): void {
    this.hung.mesh.visible = this.risen.mesh.visible = this.veil.mesh.visible = false;
  }
  end(): void {
    for (const p of [this.glass, this.blood, this.bats, this.strands, this.spills, this.glooms]) p.end();
  }
  bat(x: number, y: number, z: number, size: number, seed: number, left = 1): void {
    if (left > 0.05) this.bats.face(x, y, z, size * 1.9, size, seed % 997, Math.min(1, left));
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
