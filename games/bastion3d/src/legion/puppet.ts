// A skeleton that samples its clips straight into the bones, and the gear hung on it. A new clip starts from whatever
// pose was last shown, so any change of mind blends, however short the clip before it.
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { padRig } from '../heroes/rig-pad.ts';

interface Lane {
  node: T.Object3D;
  kind: 'quaternion' | 'position' | 'scale';
  read: T.Interpolant;
}
/** What three's types leave out of a track. */
type Sampled = T.KeyframeTrack & { createInterpolant(): T.Interpolant };
export interface Prop {
  id: string;
  bone: string;
  at: [number, number, number];
  along?: [number, number, number];
  strike?: [number, number, number];
}
export interface Model {
  scene: T.Group;
  animations: T.AnimationClip[];
}

/** A skeleton with its clips, and the pose it left to reach the present one. */
export class Puppet {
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
    // a search of the whole body per track costs 3 ms a body
    const named = new Map<string, T.Object3D>();
    this.root.traverse((o) => {
      if (!named.has(o.name)) named.set(o.name, o);
    });
    for (const clip of model.animations) {
      this.seconds.set(clip.name, clip.duration);
      const lanes = clip.tracks.map((track): Lane => {
        const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(track.name);
        const node = named.get(nodeName);
        if (!node) throw Error(`${clip.name} moves a missing bone: ${nodeName}`);
        nodes.add(node);
        return { node, kind: propertyName as Lane['kind'], read: (track as Sampled).createInterpolant() };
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
  /** Shows `clip` at `phase` (rounds; one below 0 counts on backwards), `blend` of the way from the held pose. */
  pose(clip: string, phase: number, blend: number): void {
    const t = (phase - Math.floor(phase)) * (this.seconds.get(clip) ?? 0);
    for (const { node, kind, read } of this.lanes.get(clip) ?? []) {
      const v = read.evaluate(t);
      if (kind === 'quaternion') node.quaternion.fromArray(v).normalize();
      else node[kind].fromArray(v);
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
export function mount(gear: T.Object3D, bone: T.Object3D, p: Prop): T.Group {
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
export function shade(root: T.Object3D, casts: boolean): void {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    o.frustumCulled = false;
    if (casts) o.castShadow = true;
    o.receiveShadow = true;
  });
}
