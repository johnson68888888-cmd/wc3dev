// One body of the court on screen with its weapon in its hand.
import * as T from 'three/webgpu';
import { FAR_BODY } from '../caldera/canyon-lod.ts';
import { courtClip } from '../data/tide.ts';
import { mount, type Prop, Puppet, shade } from '../legion/puppet.ts';
import { tideModel } from './files.ts';

export class TideRig {
  readonly root: T.Object3D;
  readonly id: string;
  /** The weapon in its hand; a thrown one is hidden here. */
  readonly arm: T.Object3D | null = null;
  private readonly body: Puppet;
  private readonly near: T.Mesh[] = [];
  private readonly far: T.Mesh[] = [];
  /** Everything that throws a shadow, the unseen stand-ins too. */
  private readonly casters: T.Object3D[] = [];
  private clip = '';
  private fade = 1;

  constructor(id: string) {
    this.id = id;
    const model = tideModel(id);
    this.body = new Puppet(model);
    this.root = this.body.root;
    this.root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.frustumCulled = false;
      if (o.castShadow) this.casters.push(o);
      if (o.name === FAR_BODY) this.far.push(o);
      else if (o.layers.isEnabled(0)) this.near.push(o);
    });
    const props: Prop[] = model.scene.getObjectByName('actor')?.userData.props ?? model.scene.userData.props ?? [];
    for (const p of props) {
      const bone = this.root.getObjectByName(p.bone);
      if (!bone) throw Error(`No socket for ${p.id}`);
      const gear = tideModel(p.id).scene.clone();
      shade(gear, true);
      this.arm = mount(gear, bone, p);
    }
  }
  bone(name: string): T.Object3D {
    const b = this.root.getObjectByName(name);
    if (!b) throw Error(`${this.id} has no bone ${name}`);
    return b;
  }
  forget(): void {
    this.clip = '';
  }
  /** Shows second `t` of `clip`; a loop runs on past its end, anything else holds its last pose. */
  play(clip: string, t: number, dt: number, fade: number, loop = false): void {
    if (clip !== this.clip) {
      this.fade = this.clip ? 0 : 1;
      this.clip = clip;
      this.body.hold();
    }
    this.fade = Math.min(1, this.fade + dt / fade);
    const { seconds } = courtClip(this.id, clip);
    const u = this.fade;
    const phase = loop ? (t / seconds) % 1 : Math.min(0.9999, Math.max(0, t / seconds));
    this.body.pose(clip, phase, u * u * (3 - 2 * u));
  }
  shadowed(on: boolean): void {
    for (const m of this.casters) m.castShadow = on;
  }
  detail(far: boolean): void {
    for (const m of this.near) m.visible = !far;
    for (const m of this.far) m.visible = far;
  }
}
