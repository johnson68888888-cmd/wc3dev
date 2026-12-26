// One body per contract. The wild guardian and the player's recruit share the same rig and effects.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import { modelLoader } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { NO_DRAW } from '../app/env.ts';
import { PREFS } from '../app/prefs.ts';
import { soundField } from '../audio/battle.ts';
import { lordAt } from '../audio/sound-at.ts';
import { MIX } from '../data/battle-sound.ts';
import { CALDERA, CAST_TIME, FURNACE, MAGMA_ELITE, MOUNTAIN_LORD, type Spell } from '../data/caldera.ts';
import { chargeAt, jolt, poseAt } from '../data/caldera-beat.ts';
import { soundDue } from '../data/caldera-sound.ts';
import { SOLDIER } from '../data/units.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { hitstopTrigger } from '../fx/hitstop.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { camShake } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { registerPortrait } from '../render/portrait-studio.ts';
import { renderer, scene } from '../render/render.ts';
import { textureTurn } from '../render/texture-queue.ts';
import { texturesLater } from '../render/textures-later.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { soldierRate } from '../units/stat-mods.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { type BurnTargets, CalderaShow } from './caldera-show.ts';
import { coarseTwins, FAR_BODY, heavyMeshes } from './canyon-lod.ts';
import { finishCanyon } from './canyon-surface.ts';
import { canyonUrl } from './files.ts';
import { press } from './press.ts';

/** Shake of the ground under a full charge. */
const RUMBLE = 0.12;
/** Seconds the picture sticks per unit of shake. */
const HITSTOP = 0.1;
type Role = 'caldera' | 'colossus';
const local = new T.Vector3();
const burning: BurnTargets = {
  update(_host, t, fire): void {
    const c = G.furnace;
    if (!c) return;
    let count = 0;
    for (const key in c.contacts) {
      const r = c.contacts[key];
      if (!r.inside || r.seen !== G.step) continue;
      if (!locate(c.ally >= 0, +key)) continue;
      fire.burn(local.x, local.z, 1.9, t, r.exposure);
      if (++count === 8) break;
    }
  },
};
function locate(horde: boolean, key: number): boolean {
  if (horde) {
    const i = zRowOf(key, -1);
    if (i < 0 || Z.state[i] === ZSTATE.dying || zHiddenByFog(i)) return false;
    local.set(Z.x[i], 0, Z.z[i]);
  } else {
    const s = intruder(key);
    if (!s) return false;
    local.set(s.x, 0, s.z);
  }
  return true;
}
function intruder(id: number): Soldier | undefined {
  for (const s of SOL) if (s.id === id && s.alive) return s;
  return undefined;
}

function motion(mode: number): string {
  return mode === ANIM.move ? 'Walk' : mode === ANIM.attack ? 'Attack' : 'Idle';
}
export class FieldRig {
  readonly mixer: T.AnimationMixer;
  readonly actions = new Map<string, T.AnimationAction>();
  readonly show?: CalderaShow;
  private active?: T.AnimationAction;
  private lastTime = 0;
  /** The clip whose blow the stones borrow (the lord's rig only). */
  private readonly slam?: T.AnimationAction;
  /** Age (s) of the cast at the last frame. */
  private felt = 0;
  readonly root: T.Group;
  /** The full body and, for the wolf, its coarse twin drawn beyond the crowd LOD radius (canyon-lod.ts). */
  private readonly near: T.Object3D[] = [];
  private readonly far: T.Object3D[] = [];
  constructor(root: T.Group, clips: T.AnimationClip[], scale: number, boss = false) {
    this.root = root;
    root.traverse((o) => {
      if (o.name === FAR_BODY) this.far.push(o);
    });
    if (this.far.length) this.near.push(...heavyMeshes(root));
    this.mixer = new T.AnimationMixer(root);
    for (const clip of clips) this.actions.set(clip.name, this.mixer.clipAction(clip));
    root.scale.setScalar(scale);
    root.visible = false;
    scene.add(root);
    if (boss) {
      this.slam = this.actions.get('Fissure');
      this.show = new CalderaShow();
      this.show.attach(root);
    }
  }
  /** Draws the coarse body instead of the full one (only rigs that have one). */
  distant(on: boolean): void {
    for (const o of this.near) o.visible = !on;
    for (const o of this.far) o.visible = on;
  }
  pose(mode: number, step: number, hit: number, lag: number, spell: Spell | null, frozen = false): void {
    const t = frozen ? this.lastTime : Math.max(0, G.time - lag);
    const age = Math.max(0, (G.furnace?.age ?? 0) - lag);
    const name = spell ?? motion(mode);
    const action = this.take(name, spell);
    const length = spell ? CAST_TIME[spell] : action.getClip().duration;
    const loop = mode === ANIM.move ? step : mode === ANIM.attack ? hit : t / length;
    const phase = spell ? age / length : loop;
    if (spell) this.feel(spell, age);
    if (this.slam) press(action, this.slam, spell ?? undefined, age);
    action.paused = true;
    action.time = ((spell ? poseAt(spell, age) / length : phase) % 1) * action.getClip().duration;
    this.mixer.update(Math.min(0.18, Math.abs(t - this.lastTime)));
    this.lastTime = t;
    this.root.visible = true;
    this.show?.update(phase, length, t, burning);
  }
  /** The clip `name`, faded in when another was running. */
  private take(name: string, spell: Spell | null): T.AnimationAction {
    const action = this.actions.get(name);
    if (!action) throw Error(`Missing giant clip ${name}`);
    const old = this.active;
    if (old === action) return action;
    // a cast broken off mid-press leaves its slam pose behind
    if (this.slam && old !== this.slam) this.slam.stop();
    this.active = action.reset().play();
    if (old) action.crossFadeFrom(old, 0.13, false);
    this.show?.attach(this.root, spell ?? undefined);
    return action;
  }
  /** Sounds the cast, shakes the camera and holds the picture for an instant at each blow it has just landed. */
  private feel(spell: Spell, age: number): void {
    const from = age < this.felt ? 0 : this.felt;
    const power = jolt(spell, from, age);
    camShake(chargeAt(spell, age) ** 3 * RUMBLE);
    this.felt = age;
    const clip = soundDue(spell, from, age);
    if (clip === 'call' || clip === 'inhale')
      soundField(
        this.root.position.x,
        this.root.position.z,
        clip === 'call' ? 'unit-caldera-order' : 'unit-caldera-select',
        MIX.guard,
      );
    else if (clip) lordAt(this.root.position.x, this.root.position.z, clip);
    if (!power) return;
    camShake(power);
    hitstopTrigger(power * HITSTOP);
  }
}
let lord: FieldRig | undefined;
let elite: FieldRig | undefined;
async function load(files: ReturnType<typeof modelLoader>, role: Role): Promise<FieldRig> {
  const key = role === CALDERA ? role : 'magma-colossus';
  const { scene: root, animations } = await files.load(canyonUrl(key));
  padRig(root);
  finishCanyon(root, key);
  registerPortrait(role, root, animations);
  await coarseTwins(root, key);
  return new FieldRig(root, animations, role === CALDERA ? MOUNTAIN_LORD.sc : MAGMA_ELITE.sc, role === CALDERA);
}
/** A custom base can be founded later, after initial shader warmup. */
export function needsGuardians(): boolean {
  return !!LAYER.doc?.camps.some((c) => c.id === CALDERA) && !lord && !NO_DRAW && import.meta.env.MODE !== 'model-lab';
}
export async function loadGuardians(): Promise<void> {
  const files = modelLoader(async () => renderer, textureTurn);
  const both = Promise.all([load(files, CALDERA), load(files, 'colossus')]);
  texturesLater(files.done());
  const [boss, guard] = await both;
  lord = boss;
  elite = guard;
}

/** Begin both factions here. Soldiers are drawn after zombies, including when no camp is alive. */
export function drawGuardian(a: number): void {
  if (!lord || !elite) return;
  lord.root.visible = elite.root.visible = false;
  const lag = (1 - a) / SIM_HZ;
  lord.show?.rest(G.time - lag);
  const c = G.furnace;
  if (!c) return;
  if (!G.camps[c.camp].left) return;
  const i = zRowOf(c.wild, -1);
  if (i < 0 || zHiddenByFog(i)) return;
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  if (!inView(x, z, 14)) return;
  const y = groundY(x, z);
  lord.root.position.set(x, y, z);
  lord.root.rotation.y = c.spell ? c.yaw : lerpAngle(Z.pyaw[i], Z.yaw[i], a);
  const step = (lerp(Z.pph[i], Z.ph[i], a) * ZT[ZTYPE.fat].stride) / (TAU * MOUNTAIN_LORD.sc * FURNACE.stride);
  const hit = Math.max(0, Z.mt[i] - lag) / MOUNTAIN_LORD.rate;
  lord.pose(Z.mode[i], step, hit, lag, c.spell);
  blobPush(x, y, z, 2.3);
  hpPush(x, y + MOUNTAIN_LORD.sc + 0.5, z, 4.2, Z.hp[i] / Z.mhp[i]);
}

export function drawGiant(
  s: Soldier,
  x: number,
  y: number,
  z: number,
  a: number,
  lag: number,
  frozen: boolean,
): boolean {
  const boss = s.def.key === CALDERA;
  const actor = boss ? lord : elite;
  if (!actor || !s.alive || !inView(x, z, 14)) return false;
  const c = boss ? G.furnace : null;
  actor.root.position.set(x, y, z);
  actor.root.rotation.y = c?.spell ? c.yaw : lerpAngle(s.pyaw, s.yaw, a);
  const stride = boss ? FURNACE.stride : FURNACE.eliteStride;
  const step = (lerp(s.pph, s.ph, a) * SOLDIER.stride) / (TAU * s.def.sc * stride);
  const rate = soldierRate(s);
  const hit = FURNACE.contact + (s.shotT > rate ? -s.cd : s.shotT) / rate - lag / rate;
  actor.pose(s.mode, step, Math.max(0, hit), lag, c?.spell ?? null, frozen);
  blobPush(x, y, z, s.def.sc * 0.3);
  if (PREFS.hpBars === 'always' || (PREFS.hpBars !== 'hero' && s.hp < s.def.hp))
    hpPush(x, y + s.def.sc + 0.5, z, s.def.sc * 0.54, s.hp / s.def.hp);
  return true;
}
