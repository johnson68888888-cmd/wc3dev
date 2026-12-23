// Space cut through in mid-air: first a hair of white fire along which the picture itself has slipped, then a mouth of
// nothing with molten lips. It turns about its own length to face the eye, so it stands open from every side.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';
import { CalamityLensInk, LICKS, mawInk } from './rift-ink.ts';

/** Metres to each side of the line the picture is moved. */
const SLIPS = 17;
/** How it is this frame: `drawn` 0..1 of its length, `slip` metres, `gape` half its height in metres, `line` heat of
 *  the hair, `heat` of the lips. */
export interface RiftLook {
  drawn: number;
  slip: number;
  gape: number;
  line: number;
  heat: number;
  /** Metres by which the picture round it is drawn towards the line. */
  sucks: number;
}
export class Rift {
  readonly group = new T.Group();
  /** How far it leans as it was last drawn; positive: its end to his left is the higher one. */
  tilt = 0;
  private readonly slide = uniform(new T.Vector2());
  private readonly draw = uniform(new T.Vector2());
  private readonly look = uniform(new T.Vector4());
  private readonly half = uniform(20);
  private readonly lineHeat = uniform(0);
  private readonly lens: T.Mesh;
  private readonly maw: T.Mesh;
  private readonly m = new T.Matrix4();
  private readonly along = new T.Vector3();
  private readonly up = new T.Vector3();
  private readonly out = new T.Vector3();
  private readonly mid = new T.Vector3();

  constructor() {
    this.lens = this.plate(CalamityLensInk(this.slide, this.draw), 7);
    this.maw = this.plate(mawInk({ look: this.look, half: this.half, line: this.lineHeat }), 8);
    this.hide();
  }
  private plate(ink: T.Material, order: number): T.Mesh {
    const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), ink);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.group.add(mesh);
    return mesh;
  }
  hide(): void {
    this.lens.visible = this.maw.visible = false;
  }
  /**
   * Through (x, y, z) across `yaw`, `half` metres to each side. Its far end is lifted, so that it is not foreshortened.
   */
  show(p: readonly [number, number, number], yaw: number, half: number, l: RiftLook, seed: number): void {
    const { along, up, out, mid, m } = this;
    mid.set(...p);
    out.copy(camera.position).sub(mid);
    const far = (Math.cos(yaw) * out.x - Math.sin(yaw) * out.z) / Math.hypot(out.x, out.z, 0.01);
    const tilt = 0.06 + 0.24 * far;
    this.tilt = tilt;
    along.set(-Math.cos(yaw) * Math.cos(tilt), Math.sin(tilt), Math.sin(yaw) * Math.cos(tilt));
    up.crossVectors(out, along).normalize();
    if (up.y < 0) up.negate();
    out.crossVectors(along, up);
    this.half.value = half;
    this.lineHeat.value = l.line;
    this.look.value.set(l.drawn, l.gape, l.heat, seed);
    this.lay(this.maw, m, half, LICKS);
    this.maw.visible = l.drawn > 0;
    this.lens.visible = l.slip > 0.01 || l.sucks > 0.01;
    if (!this.lens.visible) return;
    this.lay(this.lens, m, half * 1.35, SLIPS);
    // metres along the line and across it, on the screen
    const a = mid.clone().project(camera);
    const onScreen = (way: T.Vector3, to: T.Vector2, metres: number): void => {
      const b = mid.clone().add(way).project(camera);
      to.set((b.x - a.x) / 2, (a.y - b.y) / 2).multiplyScalar(metres);
    };
    onScreen(along, this.slide.value, l.slip);
    onScreen(up, this.draw.value, l.sucks);
  }
  private lay(mesh: T.Mesh, m: T.Matrix4, half: number, high: number): void {
    const { along, up, out, mid } = this;
    m.makeBasis(along, up, out)
      .scale(this.size.set(half, high, 1))
      .setPosition(mid);
    mesh.matrix.copy(m);
    mesh.matrixWorldNeedsUpdate = true;
  }
  private readonly size = new T.Vector3();
}
