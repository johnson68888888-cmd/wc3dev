// A calamity and its life bar. Both zoom levels follow the same bones and weapon attachments.
import { lerp, lerpAngle } from '@wc3dev/core';
import * as T from 'three/webgpu';
import { FAR_BODY, swapBodies } from '../caldera/canyon-lod.ts';
import type { CalamityClip, CalamityId, ServantId } from '../data/calamity.ts';
import { CROWD_LOD } from '../data/view.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { Puppet, shade } from '../legion/puppet.ts';
import { CAM } from '../render/camera-state.ts';
import type { Calamity } from './calamity.ts';
import { calamityModel } from './files.ts';
import { floorY, LENS, worldX, worldZ } from './lens.ts';

/** Seconds a clip takes to come in over the one before. */
const FADE: Readonly<Record<string, number>> = {
  Idle: 0.3,
  Walk: 0.3,
  Alert: 0.4,
  Hurt: 0.06,
  Stagger: 0.08,
  Death: 0.15,
  Breach: 0.001,
  Birth: 0.001,
};
const LOOPS = ['Idle', 'Alert', 'Walk', 'Brood', 'Kneel'];
/** What a body needs to know of the one it belongs to. `high`: metres it stands above the ground. */
type Actor = Pick<Calamity, 'x' | 'z' | 'yaw' | 'px' | 'pz' | 'pyaw' | 'clip' | 't' | 'rate' | 'walked'> & {
  readonly buried: boolean;
  readonly high?: number;
  clipOf(): CalamityClip;
};

export class CalamityBody {
  readonly root: T.Object3D;
  readonly triangles: number;
  private readonly rig: Puppet;
  private readonly near: T.Mesh[] = [];
  private readonly far: T.Mesh[] = [];
  private distant = false;
  private clip = '';
  private fade = 1;
  private readonly spare = new T.Vector3();

  constructor(id: CalamityId | ServantId, skin: (src: T.MeshStandardMaterial) => T.Material) {
    this.rig = new Puppet(calamityModel(id));
    this.root = this.rig.root;
    shade(this.root, false);
    let count = 0;
    let mat: T.Material | undefined;
    this.root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      if (o.name === FAR_BODY) this.far.push(o);
      else if (o.layers.isEnabled(0)) {
        this.near.push(o);
        count += (o.geometry.index?.count ?? 0) / 3;
      }
      if (!(o.material instanceof T.MeshStandardMaterial)) return;
      mat ??= skin(o.material);
      o.material = mat;
    });
    this.triangles = count;
  }
  /** World place of a bone as posed now; good until the next call. */
  bone(name: string): T.Vector3 {
    const b = this.root.getObjectByName(name);
    if (!b) throw Error(`No bone ${name}`);
    return this.spare.setFromMatrixPosition(b.matrixWorld);
  }
  private play(m: Actor, t: number, dt: number): void {
    const { clip } = m;
    if (clip !== this.clip) {
      this.fade = this.clip ? 0 : 1;
      this.clip = clip;
      this.rig.hold();
    }
    this.fade = Math.min(1, this.fade + dt / (FADE[clip] ?? 0.14));
    const { seconds, stride = 1 } = m.clipOf();
    const at = clip === 'Walk' ? (m.walked / stride) * seconds : t;
    const phase = LOOPS.includes(clip) ? (at / seconds) % 1 : Math.min(0.9999, Math.max(0, at / seconds));
    const u = this.fade;
    this.rig.pose(clip, phase, u * u * (3 - 2 * u));
  }
  /** Poses it where the picture is, `lag` seconds behind the fight; false while nothing of it is to be seen. */
  show(m: Actor, dt: number, a: number, lag: number): boolean {
    const { root } = this;
    root.visible = !m.buried;
    if (m.buried) return false;
    const zoom = CROWD_LOD.panorama;
    this.distant = CAM.dist >= (this.distant ? zoom.near : zoom.far);
    swapBodies(this.near, this.far, this.distant);
    const [x, z] = [lerp(m.px, m.x, a), lerp(m.pz, m.z, a)];
    root.position.set(x, floorY(x, z) + (m.high ?? 0), z);
    root.rotation.y = lerpAngle(m.pyaw, m.yaw, a) - Math.PI / 2;
    this.play(m, Math.max(0, m.t - lag * m.rate), dt);
    root.updateMatrixWorld();
    return true;
  }
  /** Its life and the dark under it, `spots` metres ahead along its body. */
  mark(m: Calamity, spots: readonly number[], r: number): void {
    const { x, y, z } = this.root.position;
    const [dx, dz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    const { k } = LENS;
    for (const s of spots) {
      const [sx, sz] = [x + dx * s, z + dz * s];
      blobPush(worldX(sx), floorY(sx, sz) * k, worldZ(sz), r * k);
    }
    if (m.drill !== 'birth') hpPush(worldX(x), (y + m.nature.tall) * k, worldZ(z), 3, Math.max(0, m.hp / m.full));
  }
}
