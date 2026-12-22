// One helper's body and gear on screen. Clips are sampled straight into the bones; a new clip starts from whatever pose
// was last shown, so any change of mind blends, however short the clip before it.
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { FAR_BODY } from '../caldera/canyon-lod.ts';
import { DUTY } from '../data/duty.ts';
import type { Helper } from '../data/horde-industry.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { hostAsset } from './assets.ts';

interface Lane {
  node: T.Object3D;
  turn: boolean;
  read: T.Interpolant;
}
/** What three's types leave out of a track. */
type Sampled = T.KeyframeTrack & { createInterpolant(): T.Interpolant };
interface Prop {
  id: string;
  bone: string;
  at: [number, number, number];
  along?: [number, number, number];
  strike?: [number, number, number];
}
type Model = NonNullable<ReturnType<typeof hostAsset>>;

/** A skeleton with its clips, and the pose it left to reach the present one. */
class Puppet {
  readonly root: T.Object3D;
  readonly seconds = new Map<string, number>();
  private readonly lanes = new Map<string, Lane[]>();
  private readonly nodes: T.Object3D[];
  private readonly spins: T.Quaternion[];
  private readonly places: T.Vector3[];

  constructor(model: Model) {
    this.root = clone(model.scene);
    padRig(this.root);
    const nodes = new Set<T.Object3D>();
    for (const clip of model.animations) {
      this.seconds.set(clip.name, clip.duration);
      const lanes = clip.tracks.map((track): Lane => {
        const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(track.name);
        const node = this.root.getObjectByName(nodeName);
        if (!node) throw Error(`${clip.name} moves a missing bone: ${nodeName}`);
        nodes.add(node);
        return { node, turn: propertyName === 'quaternion', read: (track as Sampled).createInterpolant() };
      });
      this.lanes.set(clip.name, lanes);
    }
    this.nodes = [...nodes];
    this.spins = this.nodes.map((n) => n.quaternion.clone());
    this.places = this.nodes.map((n) => n.position.clone());
  }
  /** Keeps the shown pose as the start of the next blend. */
  hold(): void {
    this.nodes.forEach((n, k) => {
      this.spins[k].copy(n.quaternion);
      this.places[k].copy(n.position);
    });
  }
  /** Shows `clip` at `phase` (0..1), `blend` of the way from the held pose. */
  pose(clip: string, phase: number, blend: number): void {
    const t = phase * (this.seconds.get(clip) ?? 0);
    for (const { node, turn, read } of this.lanes.get(clip) ?? []) {
      const v = read.evaluate(t);
      if (turn) node.quaternion.fromArray(v).normalize();
      else node.position.fromArray(v);
    }
    if (blend >= 1) return;
    this.nodes.forEach((n, k) => {
      n.quaternion.slerp(this.spins[k], 1 - blend);
      n.position.lerp(this.places[k], 1 - blend);
    });
  }
}

const UP = new T.Vector3();
const AHEAD = new T.Vector3();
const SIDE = new T.Vector3();
/** Hangs `gear` where the bake held it: hafts run up its +Y and strike along +Z. */
function mount(gear: T.Object3D, bone: T.Object3D, p: Prop): T.Group {
  const seat = new T.Group();
  seat.position.fromArray(p.at);
  if (p.along && p.strike) {
    UP.fromArray(p.along).normalize();
    AHEAD.fromArray(p.strike).addScaledVector(UP, -AHEAD.dot(UP)).normalize();
    SIDE.crossVectors(UP, AHEAD);
    seat.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(SIDE, UP, AHEAD));
  }
  seat.add(gear);
  bone.add(seat);
  return seat;
}
function shade(root: T.Object3D, casts: boolean): void {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.frustumCulled = false;
    if (casts) o.castShadow = true;
    o.receiveShadow = true;
  });
}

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
