// The Thornwood's effects in the shared lab: one WoodlandFx for every forest stand, filled once a frame from each
// actor's attack phase, the stag's thorn tide and the camera distance. The stand meshes and clips stay as delivered.
import * as T from 'three/webgpu';
import { THORN_TIDE } from '../data/thornwood-lab.ts';
import { camera } from '../render/render.ts';
import { BeetleWork, BoarWork, SpiderWork, YakWork } from './woodland-beasts.ts';
import { OakWork, PikemanWork } from './woodland-folk.ts';
import { type Moment, WoodlandFx, type Work } from './woodland-fx.ts';
import { HunterWork, PriestessWork } from './woodland-shots.ts';
import { SiteWork, sitePlan } from './woodland-sites.ts';
import { StagWork } from './woodland-stag.ts';

const ACTORS: Record<string, (root: T.Object3D) => Work> = {
  'crown-stag': (r) => new StagWork(r),
  'tomb-oak': (r) => new OakWork(r),
  'tusk-boar': (r) => new BoarWork(r),
  'web-spider': (r) => new SpiderWork(r),
  'iron-stag-beetle': (r) => new BeetleWork(r),
  'woodland-pikeman': (r) => new PikemanWork(r),
  'net-hunter': (r) => new HunterWork(r),
  'ivory-priestess': (r) => new PriestessWork(r),
  'caravan-yak': (r) => new YakWork(r),
};

/** The effect work for one mounted Thornwood model, built while its rig is still in the rest pose. */
export function woodlandWork(root: T.Object3D, key: string): Work | undefined {
  if (ACTORS[key]) return ACTORS[key](root);
  return sitePlan(key) ? new SiteWork(root, key) : undefined;
}

type Contact = readonly [number, number, number];
type Drawn = { root: T.Group; work?: Work };
const at = new T.Vector3();
const OVERVIEW = { x: -19, z: 52 };

export class WoodlandStage {
  readonly fx = new WoodlandFx();
  private readonly moment: Moment = {
    t: 0,
    dt: 0,
    jump: false,
    phase: -1,
    duration: 1,
    cast: -1,
    aim: new T.Vector3(),
    view: 0,
  };

  /** Once a frame before the stands draw; `x, z` is the ground in view. The overview keeps the marks on the stag's
   *  clearing, where the thorn tide runs out. */
  begin(clock: number, dt: number, focus?: { x: number; z: number }): void {
    const m = this.moment;
    const { x, z } = focus ?? OVERVIEW;
    m.jump = this.fx.begin(clock, dt, x, z);
    m.t = clock;
    m.dt = dt;
  }

  /** An actor this frame: its attack phase (-1 when not attacking), clip length and thorn tide age (-1 for none). */
  actor(s: Drawn, contact: Contact, phase: number, duration: number, cast = -1): void {
    if (!s.work) return;
    const m = this.moment;
    m.phase = phase;
    m.duration = duration;
    m.cast = cast;
    s.root.localToWorld(m.aim.fromArray(contact));
    m.view = camera.position.distanceTo(s.root.getWorldPosition(at));
    s.work.draw(this.fx, m);
  }

  site(s: Drawn): void {
    if (!s.work) return;
    this.moment.phase = this.moment.cast = -1;
    this.moment.view = camera.position.distanceTo(s.root.getWorldPosition(at));
    s.work.draw(this.fx, this.moment);
  }

  end(): void {
    this.fx.end();
  }
}

/** The stag's thorn tide on its own clock: the Attack clip once, then a rest. Sets the pose, returns the cast age. */
export function thornClock(mixer: T.AnimationMixer, duration: number, elapsed: number): number {
  const cast = elapsed % (duration + THORN_TIDE.rest);
  mixer.setTime(cast < duration ? cast : 0);
  return cast;
}

export const thornCycle = (duration: number): number => duration + THORN_TIDE.rest;
