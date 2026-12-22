// One helper's body and gear on screen (puppet.ts plays the clips).
import * as T from 'three/webgpu';
import { FAR_BODY } from '../caldera/canyon-lod.ts';
import { DUTY } from '../data/duty.ts';
import type { Helper } from '../data/horde-industry.ts';
import { hostAsset } from './assets.ts';
import { type Model, mount, type Prop, Puppet, shade } from './puppet.ts';

export class DutyRig {
  readonly root: T.Object3D;
  readonly job: Helper;
  /** The strapped load, hidden while there is none. */
  load: T.Object3D | null = null;
  private readonly puppets: Puppet[] = [];
  private readonly near: T.Mesh[] = [];
  private readonly far: T.Mesh[] = [];
  private clip = '';
  private fade = 1;

  private constructor(job: Helper, body: Model, gear: Model[]) {
    this.job = job;
    const main = new Puppet(body);
    this.root = main.root;
    this.puppets.push(main);
    main.root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.frustumCulled = false;
        if (o.name === FAR_BODY) this.far.push(o);
        else if (!o.layers.isEnabled(0)) return;
        else this.near.push(o);
      }
    });
    const props: Prop[] = body.scene.getObjectByName('actor')?.userData.props ?? body.scene.userData.props;
    DUTY[job].gear.forEach((g, k) => {
      const p = props.find((x) => x.id === g.id);
      const bone = p && this.root.getObjectByName(p.bone);
      if (!p || !bone) throw Error(`No socket for ${g.id}`);
      let model: T.Object3D;
      if (g.cloth) {
        const cloth = new Puppet(gear[k]);
        this.puppets.push(cloth);
        model = cloth.root;
      } else model = gear[k].scene.clone();
      shade(model, true);
      const seat = mount(model, bone, p);
      if (g.load) this.load = seat;
    });
  }
  /** A new body, once its files are here. */
  static make(job: Helper): DutyRig | undefined {
    const body = hostAsset(job);
    const gear = DUTY[job].gear.map((g) => hostAsset(g.id));
    if (!body || gear.some((g) => !g)) return;
    return new DutyRig(job, body, gear as Model[]);
  }
  get clips(): ReadonlyMap<string, number> {
    return this.puppets[0].seconds;
  }
  /** Forgets the last pose: the rig now shows somebody else. */
  forget(): void {
    this.clip = '';
  }
  /** `jump`: the same clip goes on elsewhere in its run, so it blends too. */
  play(clip: string, phase: number, dt: number, fade: number, jump = false): void {
    if (clip !== this.clip || jump) {
      this.fade = this.clip ? 0 : 1;
      this.clip = clip;
      for (const p of this.puppets) p.hold();
    }
    this.fade = Math.min(1, this.fade + dt / fade);
    const u = this.fade;
    for (const p of this.puppets) p.pose(clip, phase, u * u * (3 - 2 * u));
  }
  detail(far: boolean): void {
    for (const m of this.near) m.visible = !far;
    for (const m of this.far) m.visible = far;
  }
}
