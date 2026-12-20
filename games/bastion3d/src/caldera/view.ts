// One body per contract. The wild guardian and the player's recruit share the same rig and effects.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import { modelLoader } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { NO_DRAW } from '../app/env.ts';
import { PREFS } from '../app/prefs.ts';
import { CALDERA, CAST_TIME, FURNACE, MAGMA_ELITE, MOUNTAIN_LORD, type Spell } from '../data/caldera.ts';
import { SOLDIER } from '../data/units.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { inView } from '../render/in-view.ts';
import { registerPortrait } from '../render/portrait-studio.ts';
import { renderer, scene } from '../render/render.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { soldierRate } from '../units/stat-mods.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import type { CalderaFire } from './caldera-fire.ts';
import { CalderaShow } from './caldera-show.ts';
import { finishCanyon, pulseCanyon } from './canyon-surface.ts';
import { giantFiles } from './files.ts';

type Role = 'caldera' | 'colossus';
const local = new T.Vector3();
const burning = {
  update(host: T.Group, t: number, fire: CalderaFire): void {
    const c = G.furnace;
    if (!c) return;
    let count = 0;
    for (const key in c.contacts) {
      const r = c.contacts[key];
      if (!r.inside || r.seen !== G.step) continue;
      if (!locate(c.ally >= 0, +key)) continue;
      host.worldToLocal(local);
      fire.burn(local.x, local.z, 1.9 / host.scale.x, t, r.exposure);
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
class Giant {
  readonly mixer: T.AnimationMixer;
  readonly actions = new Map<string, T.AnimationAction>();
  readonly show?: CalderaShow;
  private active?: T.AnimationAction;
  private lastTime = 0;
  readonly root: T.Group;
  constructor(root: T.Group, clips: T.AnimationClip[], role: Role) {
    this.root = root;
    this.mixer = new T.AnimationMixer(root);
    for (const clip of clips) this.actions.set(clip.name, this.mixer.clipAction(clip));
    root.scale.setScalar(role === CALDERA ? MOUNTAIN_LORD.sc : MAGMA_ELITE.sc);
    root.visible = false;
    scene.add(root);
    if (role === CALDERA) {
      this.show = new CalderaShow();
      this.show.attach(root);
    }
  }
  pose(mode: number, step: number, hit: number, lag: number, spell: Spell | null, frozen = false): void {
    const t = frozen ? this.lastTime : Math.max(0, G.time - lag);
    const age = Math.max(0, (G.furnace?.age ?? 0) - lag);
    const name = spell ?? motion(mode);
    const action = this.actions.get(name);
    if (!action) throw Error(`Missing giant clip ${name}`);
    if (this.active !== action) {
      const old = this.active;
      this.active = action.reset().play();
      if (old) action.crossFadeFrom(old, 0.13, false);
      this.show?.attach(this.root, spell ?? undefined);
    }
    const length = spell ? CAST_TIME[spell] : action.getClip().duration;
    const phase = spell ? age / length : mode === ANIM.move ? step : mode === ANIM.attack ? hit : t / length;
    action.paused = true;
    action.time = (phase % 1) * action.getClip().duration;
    this.mixer.update(Math.min(0.18, Math.abs(t - this.lastTime)));
    this.lastTime = t;
    this.root.visible = true;
    this.show?.update(phase, length, t, burning);
  }
}
let lord: Giant | undefined;
let elite: Giant | undefined;
async function load(files: ReturnType<typeof modelLoader>, role: Role): Promise<Giant> {
  const key = role === CALDERA ? role : 'magma-colossus';
  const { scene: root, animations } = await files.load(giantFiles[key]);
  padRig(root);
  finishCanyon(root, key);
  registerPortrait(role, root, animations);
  return new Giant(root, animations, role);
}
/** Other maps never need these meshes, textures or shaders. Reuse the pool's results across canyon restarts. */
export function needsGuardians(): boolean {
  return !!G.furnace && !lord && !NO_DRAW && import.meta.env.MODE !== 'model-lab';
}
export async function loadGuardians(): Promise<void> {
  const files = modelLoader(async () => renderer, menuTurn);
  const [boss, guard] = await Promise.all([load(files, CALDERA), load(files, 'colossus'), files.done()]);
  lord = boss;
  elite = guard;
}

/** Begin both factions here. Soldiers are drawn after zombies, including when no camp is alive. */
export function drawGuardian(a: number): void {
  if (!lord || !elite) return;
  lord.root.visible = elite.root.visible = false;
  const c = G.furnace;
  if (!c) return;
  const lag = (1 - a) / SIM_HZ;
  pulseCanyon(G.time - lag);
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
