// Draws the crowned stag in a match: his body, his fall, and through StagWork everything he sheds and casts. All of it
// follows from the sim's state, so a paused, loaded or replayed match shows the same picture.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import { modelLoader } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { NO_DRAW } from '../app/env.ts';
import { coarseTwins } from '../caldera/canyon-lod.ts';
import { finishCanyon } from '../caldera/canyon-surface.ts';
import { FURNACE } from '../data/caldera.ts';
import { blowsBetween } from '../data/cast-beat.ts';
import { CROWN_STAG, STAG } from '../data/lords.ts';
import { bloodCharge, castPhase, STAG_BLOWS } from '../data/stag-beat.ts';
import { THORN_TIDE } from '../data/thornwood-skills.ts';
import { SOLDIER } from '../data/units.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { borrowFirelight } from '../fire/flames.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { hitstopTrigger } from '../fx/hitstop.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { registerPortrait } from '../render/portrait-studio.ts';
import { camera, renderer, scene } from '../render/render.ts';
import { textureTurn } from '../render/texture-queue.ts';
import { texturesLater } from '../render/textures-later.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { soldierRate } from '../units/stat-mods.ts';
import { SOL } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { inSight, zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { CAST_CLIPS, castClips } from './cast-clips.ts';
import { stagShadow, stagUrl, startStag } from './files.ts';
import { castLength, strikeAfter } from './stag.ts';
import type { CastMark, StagState } from './stag-state.ts';
import { type Moment, WoodlandFx } from './woodland-fx.ts';
import { StagHeart } from './woodland-heart.ts';
import { thornPools } from './woodland-props.ts';
import { FALL, StagWork } from './woodland-stag.ts';

/** Metres one stride of the Walk clip covers, and where the blow lands ahead of him. */
const STRIDE = 0.379 * CROWN_STAG.sc;
const CONTACT = 0.822 * CROWN_STAG.sc;
/** His flank is this far from his middle: he lies on it that high. */
const FLANK = 0.13 * CROWN_STAG.sc;
/** Seconds after his death at which he begins to sink, and metres a second he does. */
const SINK = { from: 2, speed: 2.6 } as const;
/** The fire pool's slot he lends; the lords of the canyon take 0 and 1. */
const LIGHT_SLOT = 2;
/** Shake of the ground under a full charge, and seconds the picture sticks per unit of a blow's shake. */
const RUMBLE = 0.12;
const HITSTOP = 0.1;

class StagRig {
  readonly root: T.Group;
  readonly fx: WoodlandFx;
  private readonly marks: CastMark[] = [];
  private readonly mixer: T.AnimationMixer;
  private readonly actions: ReadonlyMap<string, T.AnimationAction>;
  private readonly heart: StagHeart;
  private readonly work: StagWork;
  private active?: T.AnimationAction;
  private last = 0;
  /** Second of the running cast up to which its blows have been felt. */
  private felt = 0;
  private readonly m: Moment = {
    ...{ t: 0, dt: 0, jump: true, phase: -1, duration: CROWN_STAG.rate, cast: -1, skill: 0, target: false, view: 0 },
    aim: new T.Vector3(),
  };

  constructor(root: T.Group, clips: readonly T.AnimationClip[], fx: WoodlandFx) {
    this.root = root;
    this.fx = fx;
    this.heart = new StagHeart(root);
    this.work = new StagWork(root, this.marks);
    this.mixer = new T.AnimationMixer(root);
    this.actions = new Map([...clips, ...castClips(clips)].map((c) => [c.name, this.mixer.clipAction(c)]));
    root.visible = fx.group.visible = false;
    scene.add(root, fx.group);
  }

  hide(): void {
    this.root.visible = this.fx.group.visible = false;
  }

  /** Starts this frame's effects round (x, z), where he is or was. */
  begin(t: number, c: StagState, x: number, z: number): void {
    const { m } = this;
    for (const [k, mark] of c.marks.entries()) this.marks[k] = mark;
    m.jump = this.fx.begin(t, Math.max(0, t - this.last), x, z) || !this.fx.group.visible;
    m.dt = m.jump ? 0 : t - this.last;
    m.t = t;
    m.view = camera.position.distanceTo(m.aim.set(x, groundY(x, z), z));
    this.last = t;
    this.root.visible = false;
    this.fx.group.visible = true;
  }

  /** Clip `name` at `phase` 0..1; `blow` is how far his attack or cast is, -1 for neither. */
  pose(name: string, phase: number, blow: number, c: StagState): void {
    const action = this.actions.get(name);
    if (!action) throw Error(`The stag has no ${name}`);
    if (this.active !== action) {
      const old = this.active;
      this.active = action.reset().play();
      if (old) action.crossFadeFrom(old, 0.13, false);
    }
    const { duration } = action.getClip();
    action.paused = true;
    action.time = (phase % 1) * duration;
    const { m } = this;
    this.mixer.update(Math.min(0.18, m.dt));
    m.phase = blow;
    m.duration = c.cast < 0 ? CROWN_STAG.rate : castLength(c.cast);
    m.cast = c.cast < 0 ? -1 : c.age;
    m.skill = Math.max(0, c.cast);
    this.root.visible = true;
  }

  /** Clip and effects of the cast he is in, `lag` seconds before the sim's step; the camera feels its blows. */
  cast(c: StagState, lag: number): void {
    const k = c.cast;
    const age = Math.max(0, c.age - lag);
    this.pose(CAST_CLIPS[k], Math.min(0.999, age / castLength(k)), castPhase(k, age), c);
    const from = age < this.felt ? 0 : this.felt;
    const power = blowsBetween(STAG_BLOWS[k], from, age);
    this.felt = age;
    camShake(bloodCharge(k, age - strikeAfter(k)) ** 3 * RUMBLE);
    if (!power) return;
    camShake(power);
    hitstopTrigger(power * HITSTOP);
  }

  /** His body and its effects; `dead` seconds after his death, below 0 while he lives. */
  draw(dead: number): void {
    const { m } = this;
    this.heart.update(m.t, Math.max(0, m.phase), dead < 0 ? 1 : Math.max(0, 1 - dead));
    this.root.updateMatrixWorld(true);
    m.aim.set(0, 0, CONTACT / CROWN_STAG.sc).applyMatrix4(this.root.matrixWorld);
    this.work.draw(this.fx, m, dead);
  }

  /** Only what he left on the ground: he is out of sight or gone. */
  lie(): void {
    this.work.lie(this.fx, this.m);
  }

  end(): void {
    this.fx.end();
    const [light] = this.fx.lights;
    if (light.intensity > 0) borrowFirelight(light, LIGHT_SLOT);
  }
}

let stag: StagRig | undefined;
export function needsStag(): boolean {
  return !!LAYER.doc?.camps.some((c) => c.id === STAG) && !stag && !NO_DRAW && import.meta.env.MODE !== 'model-lab';
}
export async function loadStag(): Promise<void> {
  const files = modelLoader(async () => renderer, textureTurn);
  startStag(files);
  texturesLater(files.done());
  const [model, pools] = await Promise.all([files.load(stagUrl), thornPools(files)]);
  model.scene.rotation.y = -Math.PI / 2;
  const root = new T.Group();
  root.add(model.scene);
  padRig(root);
  finishCanyon(root, STAG);
  registerPortrait(STAG, root, model.animations);
  await coarseTwins(root, STAG, stagShadow);
  root.scale.setScalar(CROWN_STAG.sc);
  root.updateMatrixWorld(true);
  stag = new StagRig(root, model.animations, new WoodlandFx(pools));
}

/** Seconds after the strike of a cast by which nothing of it is left. */
const GONE = 6;
/** Something he cast still shows, somewhere the player can see. */
function lying(c: StagState, t: number): boolean {
  for (const m of c.marks) {
    if (t - m.at > GONE) continue;
    const far = m.run || THORN_TIDE.far;
    if (inSight(m.x, m.z) || inSight(m.x + Math.sin(m.yaw) * far, m.z + Math.cos(m.yaw) * far)) return true;
  }
  return false;
}

function alive(rig: StagRig, c: StagState, i: number, a: number, lag: number): void {
  const x = rig.root.position.x;
  const z = rig.root.position.z;
  rig.root.rotation.set(0, c.cast < 0 ? lerpAngle(Z.pyaw[i], Z.yaw[i], a) : c.marks[c.cast].yaw, 0);
  if (c.cast >= 0) rig.cast(c, lag);
  else if (Z.mode[i] === ANIM.attack) {
    const phase = Math.min(0.999, Math.max(0, Z.mt[i] - lag) / CROWN_STAG.rate);
    rig.pose('Attack', phase, phase, c);
  } else if (Z.mode[i] === ANIM.move)
    rig.pose('Walk', (lerp(Z.pph[i], Z.ph[i], a) * ZT[ZTYPE.fat].stride) / (TAU * STRIDE), -1, c);
  else rig.pose('Idle', (G.time - lag) / 4, -1, c);
  rig.draw(-1);
  blobPush(x, rig.root.position.y, z, 2.1);
  hpPush(x, rig.root.position.y + CROWN_STAG.sc + 0.5, z, 4.2, Z.hp[i] / Z.mhp[i]);
}

/** His knees give, he goes over on his side, lies there, and the ground takes him. */
function dying(rig: StagRig, c: StagState, i: number, dead: number): void {
  const over = Math.min(1, dead / FALL) ** 2.2;
  const { root } = rig;
  root.rotation.set(0, Z.yaw[i], over * 1.48);
  root.position.y += Math.sin(over * 1.48) * FLANK - Math.max(0, dead - SINK.from) * SINK.speed;
  rig.pose('Attack', 0.12 + 0.24 * Math.min(1, dead / 0.6), -1, c);
  rig.draw(dead);
}

function recruited(rig: StagRig, c: StagState, t: number, a: number, lag: number): void {
  const s = SOL[c.slot];
  if (!s?.alive || s.id !== c.ally || !inView(s.x, s.z, 14)) {
    rig.hide();
    return;
  }
  const x = lerp(s.px, s.x, a);
  const z = lerp(s.pz, s.z, a);
  const y = groundY(x, z);
  rig.begin(t, c, x, z);
  rig.root.position.set(x, y, z);
  rig.root.rotation.set(0, c.cast < 0 ? lerpAngle(s.pyaw, s.yaw, a) : c.marks[c.cast].yaw, 0);
  if (c.cast >= 0) rig.cast(c, lag);
  else if (s.mode === ANIM.attack) {
    const rate = soldierRate(s);
    const phase = Math.max(0, FURNACE.contact + ((s.shotT > rate ? -s.cd : s.shotT) - lag) / rate);
    rig.pose('Attack', phase, phase, c);
  } else if (s.mode === ANIM.move) rig.pose('Walk', (lerp(s.pph, s.ph, a) * SOLDIER.stride) / (TAU * STRIDE), -1, c);
  else rig.pose('Idle', t / 4, -1, c);
  rig.draw(-1);
  blobPush(x, y, z, 2.1);
  hpPush(x, y + CROWN_STAG.sc + 0.5, z, 4.2, s.hp / s.def.hp);
  rig.end();
}

/** Every frame, with `a` between the last two steps. */
export function drawStag(a: number): void {
  if (!stag) return;
  const c = G.stag;
  if (!c) {
    stag.hide();
    return;
  }
  const lag = (1 - a) / SIM_HZ;
  const t = G.time - lag;
  if (c.ally !== -1) {
    recruited(stag, c, t, a, lag);
    return;
  }
  const i = zRowOf(c.wild, -1);
  const shown = i >= 0 && !zHiddenByFog(i) && inView(Z.x[i], Z.z[i], 14);
  if (!shown && !lying(c, t)) {
    stag.hide();
    return;
  }
  const x = i < 0 ? c.x : lerp(Z.px[i], Z.x[i], a);
  const z = i < 0 ? c.z : lerp(Z.pz[i], Z.z[i], a);
  stag.begin(t, c, x, z);
  if (shown) {
    stag.root.position.set(x, groundY(x, z), z);
    if (Z.state[i] === ZSTATE.dying) dying(stag, c, i, Math.max(0, Z.mt[i] - lag));
    else alive(stag, c, i, a, lag);
  } else stag.lie();
  stag.end();
}
