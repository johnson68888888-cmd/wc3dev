// The matriarch on screen: her body posed from the fight, its glow, and the places on it the effects start from.
import { lerp, lerpAngle } from '@wc3dev/core';
import * as T from 'three/webgpu';
import { FAR_BODY } from '../caldera/canyon-lod.ts';
import { HUNGER, MATRIARCH, matriarchClip } from '../data/calamity-matriarch.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { Puppet, shade } from '../legion/puppet.ts';
import { CAM } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { calamityModel } from './files.ts';
import { hide, hideDials } from './hide.ts';
import type { Matriarch } from './matriarch.ts';

const FADE: Record<string, number> = {
  Idle: 0.3,
  Walk: 0.3,
  Alert: 0.4,
  Hurt: 0.06,
  Stagger: 0.08,
  Death: 0.15,
  Breach: 0.001,
};
const FAR = 75;
const LOOPS = ['Idle', 'Alert', 'Walk'];

export class MatriarchBody {
  readonly root: T.Object3D;
  readonly triangles: number;
  readonly dials = hideDials();
  private readonly rig: Puppet;
  private readonly near: T.Mesh[] = [];
  private readonly far: T.Mesh[] = [];
  private clip = '';
  private fade = 1;
  private readonly spare = new T.Vector3();

  constructor() {
    this.rig = new Puppet(calamityModel('M33'));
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
      mat ??= hide(o.material, this.dials);
      o.material = mat;
    });
    this.triangles = count;
  }
  /** World place of a bone as posed now. */
  bone(name: string): T.Vector3 {
    const b = this.root.getObjectByName(name);
    if (!b) throw Error(`The matriarch has no bone ${name}`);
    return this.spare.setFromMatrixPosition(b.matrixWorld);
  }
  private play(m: Matriarch, t: number, dt: number): void {
    const { clip } = m;
    if (clip !== this.clip) {
      this.fade = this.clip ? 0 : 1;
      this.clip = clip;
      this.rig.hold();
    }
    this.fade = Math.min(1, this.fade + dt / (FADE[clip] ?? 0.14));
    const { seconds, stride = 1 } = matriarchClip(clip);
    const at = clip === 'Walk' ? (m.walked / stride) * seconds : t;
    const phase = LOOPS.includes(clip) ? (at / seconds) % 1 : Math.min(0.9999, Math.max(0, at / seconds));
    const u = this.fade;
    this.rig.pose(clip, phase, u * u * (3 - 2 * u));
  }
  show(m: Matriarch, dt: number, a: number, lag: number): void {
    const { root, dials } = this;
    root.visible = !m.buried;
    if (m.buried) return;
    const [x, z] = [lerp(m.px, m.x, a), lerp(m.pz, m.z, a)];
    const t = Math.max(0, m.t - lag * m.rate);
    const y = groundY(x, z);
    root.position.set(x, y, z);
    root.rotation.y = lerpAngle(m.pyaw, m.yaw, a) - Math.PI / 2;
    this.play(m, t, dt);
    const far = CAM.dist > FAR;
    for (const o of this.near) o.visible = !far;
    for (const o of this.far) o.visible = far;
    root.updateMatrixWorld();
    const rage = Math.min(1, m.frenzy) * (0.9 + 0.3 * Math.sin(m.t * 9));
    const { maw, eyes } = dials;
    const want = m.down ? 0 : heat(m, t) + rage + (0.25 * m.hunger) / HUNGER.full;
    maw.value += (want - maw.value) * Math.min(1, dt * 10);
    eyes.value += ((m.down ? Math.max(0, 1 - t * 0.6) : 1 + rage + want * 0.4) - eyes.value) * Math.min(1, dt * 8);
    const flat = m.clip === 'Dive' || m.clip === 'Breach';
    if (flat || m.down) return;
    const [dx, dz] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    for (const k of [-4, -1, 2.4]) blobPush(x + dx * k, groundY(x + dx * k, z + dz * k), z + dz * k, 2.2);
    if (m.drill !== 'birth') hpPush(x, y + 9.4, z, 4.4, Math.max(0, m.hp / MATRIARCH.hp));
  }
}
/** How hot her throat is: it gathers before a blow and is spent after. */
function heat(m: Matriarch, t: number): number {
  const { hits } = matriarchClip(m.clip);
  if (!hits) return 0.12;
  const [first, last] = [hits[0], hits[hits.length - 1]];
  if (t < first) return 0.12 + 1.1 * (t / first) ** 2;
  return t < last ? 1.2 : 0.12 + 1.1 * Math.exp(-(t - last) * 3);
}
