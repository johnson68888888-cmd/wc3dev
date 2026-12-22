// The Thornwood's effects in the shared lab: one WoodlandFx for every forest stand, filled once a frame from each
// actor's attack phase, its skill cast and the camera distance. The stand meshes and clips stay as delivered.
import * as T from 'three/webgpu';
import { STAG_END } from '../data/stag-beat.ts';
import { labCast } from '../data/thornwood-skills.ts';
import { camera } from '../render/render.ts';
import { type Moment, WoodlandFx } from '../thornwood/woodland-fx.ts';
import { BeetleWork, BoarWork, SpiderWork, YakWork } from './woodland-beasts.ts';
import { OakWork, PikemanWork } from './woodland-folk.ts';
import type { LabFx, Work } from './woodland-kit.ts';
import { propPools } from './woodland-props.ts';
import { HunterWork, PriestessWork } from './woodland-shots.ts';
import { SiteWork, sitePlan } from './woodland-sites.ts';
import { StagShow } from './woodland-stag-show.ts';

const ACTORS: Record<string, (root: T.Object3D) => Work> = {
  'crown-stag': (r) => new StagShow(r),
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
/** Middle of the stag's clearing, ahead of him, so the whole thorn strip fits the window of ground marks. */
const CLEARING = { x: -19, z: 52 };

export class WoodlandStage {
  readonly fx: LabFx = new WoodlandFx(propPools());
  private readonly moment: Moment = {
    t: 0,
    dt: 0,
    jump: false,
    phase: -1,
    duration: 1,
    cast: -1,
    skill: 0,
    target: false,
    aim: new T.Vector3(),
    view: 0,
  };

  constructor() {
    this.fx.group.add(...this.fx.lights);
  }

  /** Once a frame before the stands draw. Ground marks are kept round `focus`; for the stag and the overview, on his
   *  clearing. */
  begin(clock: number, dt: number, focus?: { x: number; z: number; model: string }): void {
    const m = this.moment;
    const { x, z } = focus && focus.model !== 'crown-stag' ? focus : CLEARING;
    m.jump = this.fx.begin(clock, dt, x, z);
    m.t = clock;
    m.dt = dt;
  }

  /** An actor this frame: its attack phase (-1 when not attacking), clip length, the cast age of its skill
   *  number `skill` (-1 for none) and whether the practice target stands at `contact`. */
  actor(s: Drawn, contact: Contact, phase: number, duration: number, cast = -1, skill = 0, target = false): void {
    if (!s.work) return;
    const m = this.moment;
    m.phase = phase;
    m.duration = duration;
    m.cast = cast;
    m.skill = skill;
    m.target = target;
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

/** Seconds from one skill cast of `model` to the next: the Attack clip once, then a rest. */
export const castLap = (model: string | undefined, duration: number): number => duration + (labCast(model)?.rest ?? 0);

/** The overview's stag takes his plain blow and his two thorn skills in turn, each on a lap of its own. */
const TURNS = ['Attack', 'Cast', 'Cast2'] as const;
export function stagTurn(t: number): { motion: (typeof TURNS)[number]; turn: number; cast: number } {
  const lap = castLap('crown-stag', STAG_END[1]);
  const turn = Math.floor(t / lap) % TURNS.length;
  return { motion: TURNS[turn], turn, cast: t % lap };
}

/** A skill cast on its own clock. Sets the pose, returns the cast's age. */
export function castClock(mixer: T.AnimationMixer, model: string | undefined, duration: number, t: number): number {
  const cast = t % castLap(model, duration);
  mixer.setTime(cast < duration ? cast : 0);
  return cast;
}
