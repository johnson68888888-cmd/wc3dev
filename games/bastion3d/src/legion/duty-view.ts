// The horde's helpers on screen: one pooled rig per visible helper, driven by what the simulation has it do.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import { horde } from '../ai/horde-state.ts';
import { DUTY, DUTY_VIEW as DV } from '../data/duty.ts';
import type { Helper } from '../data/horde-industry.ts';
import { ZT } from '../data/zombies.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { fxDust } from '../fx/particles.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { hostAsset } from './assets.ts';
import { type Memory, type Showing, shifting, stance } from './duty-pose.ts';
import { DutyRig } from './duty-rig.ts';

interface Actor extends Memory {
  /** Last shown step phase and clip share. */
  step: number;
  phase: number;
  clip: string;
  yaw: number;
  /** 0..1: how far the load is strapped on. */
  tied: number;
  /** Clip clock (s) and the last frame that drew it. */
  clock: number;
  seen: number;
  rig: DutyRig | null;
}
/** Helpers met so far, by zombie id: a corpse has already left the industry's list. */
const actors = new Map<number, Actor>();
const spare: DutyRig[] = [];
let frame = 0;
let now = 0;
let dt = 0;

function release(a: Actor): void {
  if (!a.rig) return;
  a.rig.root.visible = false;
  spare.push(a.rig);
  a.rig = null;
}
/** Starts a frame: loads what the industry has hired and drops actors that left. */
export function beginDuty(time: number): void {
  frame++;
  dt = Math.min(0.1, Math.max(0, time - now));
  if (time < now) {
    for (const a of actors.values()) release(a);
    actors.clear();
  }
  now = time;
  for (const h of horde()?.industry.helpers ?? []) {
    let a = actors.get(h.id);
    if (a?.job !== h.job) {
      if (a) release(a);
      hostAsset(h.job);
      for (const g of DUTY[h.job].gear) hostAsset(g.id);
      a = fresh(h.job, h.loaded);
      actors.set(h.id, a);
    }
    if (a.loaded !== h.loaded) a.shifted = 0;
    a.loaded = h.loaded;
    a.seen = Math.max(a.seen, frame - 1);
  }
}
function fresh(job: Helper, loaded: boolean): Actor {
  const clocks = {
    gait: 0,
    stood: 0,
    shifted: Number.POSITIVE_INFINITY,
    step: Number.NaN,
    phase: 0,
    clip: '',
    yaw: 0,
    clock: 0,
  };
  return { job, loaded, ...clocks, tied: loaded ? 1 : 0, seen: frame, rig: null };
}
function rigFor(a: Actor): DutyRig | undefined {
  if (a.rig) return a.rig;
  const k = spare.findIndex((r) => r.job === a.job);
  const rig = k >= 0 ? spare.splice(k, 1)[0] : DutyRig.make(a.job);
  if (!rig) return;
  if (k < 0) scene.add(rig.root);
  rig.forget();
  rig.root.visible = true;
  a.rig = rig;
  a.clip = '';
  a.step = Number.NaN;
  return rig;
}

/** Whether a playing clip jumped inside its run by more than a frame can explain. */
const skipped = (from: number, to: number, long: number): boolean => {
  const d = (to - from + 1) % 1;
  return d * long > dt + 0.12;
};
function facing(a: Actor, yaw: number, s: Showing, x: number, z: number): number {
  const want = s.face ? Math.atan2(s.face.x - x, s.face.z - z) : yaw;
  // only a smith turns apart from the simulation, and turns back as smoothly
  const k =
    a.job !== 'H01' || !a.clip ? 1 : 1 - Math.exp(-DV.turn * dt * (s.clip === 'Work' || s.clip === 'Idle' ? 1 : 4));
  a.yaw = lerpAngle(a.yaw, want, k);
  return a.yaw;
}
function strap(a: Actor, rig: DutyRig): void {
  if (!rig.load) return;
  // standing, the load changes when the clip has it in hand; on the move at once
  const at = shifting(a, rig.clips)?.at ?? 0;
  if (a.shifted >= at) a.tied = Math.min(1, Math.max(0, a.tied + (a.loaded ? dt : -dt) / DV.tie));
  rig.load.visible = a.tied > 0;
  rig.load.scale.setScalar(0.4 + 0.6 * a.tied);
}

/** Draws helper `i`; false while its files are on their way, so that the crowd stands in. */
export function showDuty(i: number, a: number, lag: number, far: boolean, bar: boolean): boolean {
  const actor = actors.get(Z.id[i]);
  if (!actor) return false;
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  actor.seen = Math.max(actor.seen, frame);
  if (!inView(x, z, 4) || zHiddenByFog(i)) return true;
  const rig = rigFor(actor);
  if (!rig) return false;
  actor.seen = frame + 1;
  const type = ZT[Z.type[i]];
  const step = lerp(Z.pph[i], Z.ph[i], a);
  const went = actor.step >= 0 ? Math.max(0, ((step - actor.step) * type.stride) / TAU) : 0;
  actor.step = step;
  actor.stood += dt;
  actor.shifted += dt;
  const speed = Math.hypot(Z.vx[i], Z.vz[i]);
  const mt = Math.max(0, Z.mt[i] - lag);
  const s = stance(i, actor, rig.clips, { went, speed, mt });
  const dead = Z.state[i] === ZSTATE.dying;
  const y = groundY(x, z) - (dead ? Math.max(0, mt - DUTY[actor.job].sink) * DV.sink : 0);
  rig.root.position.set(x, y, z);
  rig.root.rotation.y = facing(actor, lerpAngle(Z.pyaw[i], Z.yaw[i], a), s, x, z) - Math.PI / 2;
  animate(actor, rig, s, x, z);
  strap(actor, rig);
  rig.detail(far);
  const { height } = DUTY[actor.job];
  if (y > groundY(x, z) - 0.1) blobPush(x, y, z, height * 0.28);
  if (bar && !dead) hpPush(x, y + height + 0.25, z, height * 0.42, Z.hp[i] / Z.mhp[i]);
  return true;
}
function animate(a: Actor, rig: DutyRig, s: Showing, x: number, z: number): void {
  const long = rig.clips.get(s.clip) ?? 1;
  const same = s.clip === a.clip;
  a.clock = same ? a.clock + dt : 0;
  const phase = s.phase ?? (a.clock / long) % 1;
  const jump = same && s.clip === 'Attack' && skipped(a.phase, phase, long);
  if (s.clip === 'Attack' && same && !jump) impact(a, phase * long, long, x, z);
  rig.play(s.clip, phase, dt, s.clip === 'Attack' || s.clip === 'Death' ? DV.snap : DV.fade, jump);
  a.phase = phase;
  a.clip = s.clip;
}
/** Dust under the blow, in the frame it lands. */
function impact(a: Actor, t: number, long: number, x: number, z: number): void {
  const { at, dust } = DUTY[a.job].blow;
  if (a.phase * long >= at || t < at) return;
  const reach = DUTY[a.job].height * 0.6;
  fxDust(x + Math.sin(a.yaw) * reach, z + Math.cos(a.yaw) * reach, dust, 2);
}
/** Ends a frame: rigs of helpers out of sight go back to the pool; corpses that sank are forgotten. */
export function endDuty(): void {
  for (const [id, a] of actors) {
    if (a.seen <= frame) release(a);
    if (a.seen < frame - 1) actors.delete(id);
  }
}
