// Pool visible rigs by role and keep the simulation's distance, turn and cast clock.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import { HOST, HOST_WEAPONS, type HostState, type HostType, strikeDistance, type Technique } from '../data/legion.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { inView } from '../render/in-view.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { hostAsset } from './assets.ts';
import { handOver, performing, stoodAt } from './birth.ts';
import { hostBody } from './body.ts';
import type { default as FX, HostAct, HostPose } from './effects.d.mts';
import effects from './effects.mjs';
import { HostPlayback, hearBurden, hearMove } from './sound.ts';

type HostRig = ReturnType<typeof FX.createHostRig>;
interface Slot {
  pose: HostPose;
  rig: HostRig;
  row: number;
  owner: number;
  sound: HostPlayback;
}
const pool: Slot[] = [];
const visible: HostRig[] = [];
export function resetHostView(): void {
  visible.length = 0;
  for (const slot of pool) {
    slot.rig.root.visible = false;
    slot.row = -1;
  }
}
function create(unit: HostType): Slot | undefined {
  const { id, height } = unit;
  const body = hostBody(id);
  if (!body) return;
  const pose = { id, x: 0, z: 0, drop: 0, height, turn: 0 };
  const rig = effects.createHostRig(pose, body);
  rig.weapon = body.held;
  const slot = { rig, pose, row: -1, owner: -1, sound: new HostPlayback() };
  pool.push(slot);
  return slot;
}
export function showHost(i: number, a: number): boolean {
  const unit = HOST[Z.host[i] - 1];
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  hostAsset(unit.id);
  const state = G.cohorts[Z.id[i]];
  const show = unit.boss && performing(state, i);
  if (show) {
    // the body on the temple's stage stands for the unit until it has come out
    hpPush(show.x, show.y + unit.height + 0.25, show.z, unit.height * 0.49, Z.hp[i] / Z.mhp[i]);
    return true;
  }
  if (HOST_WEAPONS[unit.id]) hostAsset(HOST_WEAPONS[unit.id]);
  if (!inView(x, z, unit.boss ? 20 : 10) || zHiddenByFog(i)) return true;
  let slot = pool.find((s) => s.owner === Z.id[i] && s.rig.id === unit.id && s.row < 0);
  slot ??= pool.find((s) => s.row < 0 && s.rig.id === unit.id) ?? create(unit);
  if (!slot) return false;
  slot.row = i;
  slot.owner = Z.id[i];
  const { rig, pose } = slot;
  pose.x = x;
  pose.z = z;
  pose.drop = groundY(x, z);
  pose.turn = lerpAngle(Z.pyaw[i], Z.yaw[i], a);
  pose.height = unit.height;
  pose.wound = 1 - Z.hp[i] / Z.mhp[i];
  const taken = unit.boss ? handOver(state) : undefined;
  pose.from = taken?.from;
  pose.carry = taken?.carry;
  rig.root.visible = true;
  visible.push(rig);
  if (Z.state[i] !== ZSTATE.dying) {
    blobPush(pose.x, pose.drop, pose.z, pose.height * 0.26);
    hpPush(pose.x, pose.drop + pose.height + 0.25, pose.z, pose.height * 0.49, Z.hp[i] / Z.mhp[i]);
  }
  return true;
}
function victims(i: number, pose: HostPose) {
  const states: { x: number; z: number; y: number; hp: number; height: number }[] = [];
  const si = Math.sin(pose.turn);
  const co = Math.cos(pose.turn);
  for (const s of SOL) {
    if (!s.alive || !canHit(Z.f[i], s.f)) continue;
    const dx = s.x - pose.x;
    const dz = s.z - pose.z;
    const x = dx * si + dz * co;
    const z = -dx * co + dz * si;
    if (x > 0 && x < 15 && Math.abs(z) < 5) states.push({ x, z, hp: s.hp, y: 0, height: 2 });
    if (states.length >= 8) break;
  }
  return states;
}
/** Metres off the ground `time` seconds into a skill that leaps, dives or digs. */
function liftAt(move: Technique, time: number): number {
  const keys = move.lift;
  if (!keys) return 0;
  const k = keys.findIndex(([at]) => time < at);
  if (k <= 0) return k ? keys[keys.length - 1][1] : keys[0][1];
  const [a, low] = keys[k - 1];
  const [b, high] = keys[k];
  return lerp(low, high, (time - a) / (b - a));
}
function actOf(state: HostState | undefined, time: number, move?: Technique): HostAct | undefined {
  if (!state || !(move?.fx || state.after.length)) return;
  return { cast: move, time, reach: state.reach, leap: state.leap, after: state.after, now: G.time };
}
function cast(i: number, slot: Slot, move: Technique, time: number, unit: HostType): void {
  const { pose, rig } = slot;
  const state = G.cohorts[Z.id[i]];
  pose.shotDistance = state.reach;
  pose.turn = Z.yaw[i];
  hearMove(slot, unit, move, time);
  const t = effects.castPhase(move, time) * rig.dur[move.index];
  const events =
    unit.id === 'F04' ? move.events.map((e) => ({ ...e, x: strikeDistance(unit, e, state.reach) })) : move.events;
  const drill = unit.boss
    ? { cast: move, time, states: victims(i, pose), front: { events, casts: [move] } }
    : undefined;
  pose.drop += liftAt(move, time);
  rig.sample(move.index, t, drill, unit.boss ? undefined : actOf(state, time, move));
}
function draw(slot: Slot, a: number, lag: number): void {
  const { rig, row: i, pose } = slot;
  const unit = HOST[Z.host[i] - 1];
  const state = G.cohorts[Z.id[i]];
  const age = Math.max(0, Z.mt[i] - lag);
  const dying = Z.state[i] === ZSTATE.dying;
  const casting = !!state && state.move >= 0 && !dying;
  const walking = !casting && !dying && Z.mode[i] === ANIM.move;
  const phase = walking ? lerp(Z.pph[i], Z.ph[i], a) / TAU : -1;
  if (unit.id === 'F02') hearBurden(slot, phase, dying ? 0 : Z.hp[i], G.time - lag, casting);
  if (!casting) slot.sound.move = undefined;
  if (dying) {
    pose.drop -= unit.height * Math.max(0, age / rig.dur[4] - 0.76);
    rig.sample(4, Math.min(age, rig.dur[4]));
  } else if (casting) cast(i, slot, unit.moves[state.move], age, unit);
  else if (walking) rig.sample(1, (phase % 1) * rig.dur[1], undefined, actOf(state, 0));
  else rig.sample(0, (G.time - (stoodAt(state) ?? -Z.vr[i])) % rig.dur[0], undefined, actOf(state, 0));
}
export function finishHostView(a: number, lag: number): void {
  const p = visible[0]?.root.position;
  effects.beginHostFrame(visible, G.time - lag, p?.x ?? 0, p?.z ?? 0);
  for (const slot of pool) if (slot.row >= 0) draw(slot, a, lag);
  effects.endHostFrame();
}
