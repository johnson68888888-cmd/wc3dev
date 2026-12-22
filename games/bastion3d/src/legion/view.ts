// Pool visible rigs by role and keep the simulation's distance, turn and cast clock.
import { lerp, lerpAngle, TAU } from '@wc3dev/core';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { HOST, HOST_WEAPONS, type HostType, strikeDistance, type Technique } from '../data/legion.ts';
import { blobPush, hpPush } from '../fx/bars.ts';
import { padRig } from '../heroes/rig-pad.ts';
import { inView } from '../render/in-view.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { zHiddenByFog } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { hostAsset } from './assets.ts';

import type { default as FX, HostPose } from './effects.d.mts';
import effects from './effects.mjs';

type HostRig = ReturnType<typeof FX.createHostRig>;
interface Slot {
  pose: HostPose;
  rig: HostRig;
  row: number;
  owner: number;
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
  const data = hostAsset(id);
  const item = HOST_WEAPONS[id];
  const weapon = item ? hostAsset(item) : null;
  if (!data || weapon === undefined) return;
  const scene = clone(data.scene);
  padRig(scene);
  const pose = { id, x: 0, z: 0, drop: 0, height, turn: 0 };
  const rig = effects.createHostRig(pose, { scene, animations: data.animations });
  if (weapon) {
    const mount = scene.userData.equipment;
    const grip = scene.getObjectByName(mount?.grip ?? 'MaceGrip');
    if (!grip) throw Error(`Missing grip: ${id}`);
    const handle = new T.Group();
    handle.position.fromArray(mount?.offset ?? [0, 0.118, 0]);
    handle.scale.setScalar(mount?.scale ?? 0.54);
    grip.add(handle);
    const prop = weapon.scene.clone();
    handle.add(prop);
    rig.weapon = prop.getObjectByProperty('isMesh', true) as T.Mesh;
  }
  const slot = { rig, pose, row: -1, owner: -1 };
  pool.push(slot);
  return slot;
}
export function showHost(i: number, a: number): boolean {
  const unit = HOST[Z.host[i] - 1];
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  hostAsset(unit.id);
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
  rig.root.visible = true;
  visible.push(rig);
  if (Z.state[i] !== ZSTATE.dying) {
    blobPush(x, pose.drop, z, unit.height * 0.26);
    hpPush(x, pose.drop + unit.height + 0.25, z, unit.height * 0.49, Z.hp[i] / Z.mhp[i]);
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
function cast(i: number, slot: Slot, move: Technique, time: number, unit: HostType): void {
  const { pose, rig } = slot;
  const state = G.cohorts[Z.id[i]];
  pose.shotDistance = state.reach;
  pose.turn = Z.yaw[i];
  const t = effects.castPhase(move, time) * rig.dur[move.index];
  const events =
    unit.id === 'F04' ? move.events.map((e) => ({ ...e, x: strikeDistance(unit, e, state.reach) })) : move.events;
  const drill = unit.boss
    ? { cast: move, time, states: victims(i, pose), front: { events, casts: [move] } }
    : undefined;
  rig.sample(move.index, t, drill);
}
function draw(slot: Slot, a: number, lag: number): void {
  const { rig, row: i, pose } = slot;
  const unit = HOST[Z.host[i] - 1];
  const state = G.cohorts[Z.id[i]];
  const age = Math.max(0, Z.mt[i] - lag);
  if (Z.state[i] === ZSTATE.dying) {
    pose.drop -= unit.height * Math.max(0, age / rig.dur[4] - 0.76);
    rig.sample(4, Math.min(age, rig.dur[4]));
  } else if (state && state.move >= 0) cast(i, slot, unit.moves[state.move], age, unit);
  else if (Z.mode[i] === ANIM.move) rig.sample(1, ((lerp(Z.pph[i], Z.ph[i], a) / TAU) % 1) * rig.dur[1]);
  else rig.sample(0, (G.time + Z.vr[i]) % rig.dur[0]);
}
export function finishHostView(a: number, lag: number): void {
  const p = visible[0]?.root.position;
  effects.beginHostFrame(visible, G.time - lag, p?.x ?? 0, p?.z ?? 0);
  for (const slot of pool) if (slot.row >= 0) draw(slot, a, lag);
  effects.endHostFrame();
}
