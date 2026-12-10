// 3D view of garrisoned soldiers standing on their building's battlements/platforms (They Are Billions style):
// reuses unit-view's instanced Crowd meshes (zero extra draw calls, zero per-frame heap allocation) and smoothly
// tracks living zombies in range with real weapon aim & shot recoil animations.
import { lerpAngle } from '@wc3dev/core';
import type { Crowd } from '@wc3dev/figure';
import { ANIM } from './anim-mode.ts';
import { BLD, type Building } from './buildings.ts';
import { garrisonPerch } from './data/garrison-slots.ts';
import { POSE_BLEND } from './data/pose.ts';
import { SHOTS } from './data/shots.ts';
import { GARRISON, UDEF, type UnitKey } from './data/units.ts';
import { UNIT_VIEW } from './data/view.ts';
import { sight } from './game-state.ts';
import { guardSwing } from './guard-pose.ts';
import { groundY } from './heights.ts';
import type { ZombieId } from './ids.ts';
import { inView } from './in-view.ts';
import { fireThrowPhase } from './soldier-pose.ts';
import { UNIT_KEYS } from './units.ts';
import { Z, ZSTATE, zRowOf } from './zombies.ts';

const MAX_SLOTS = 4;
const PERCH_SCALE = 0.9;
const TURN_RATE = 8;
/** Only cooldown jumps above `idleScan` count as a real shot (idle re-scan resets cd to SHOTS.idleScan). */
const REAL_SHOT_CD = SHOTS.idleScan + 0.05;
const SWITCH_D2_FACTOR = 0.75;

// Preallocated view-side animation state indexed by `b.id * MAX_SLOTS + slot`
let cap = 128;
let vGen = new Int32Array(cap);
let vTarget = new Int32Array(cap);
let vPrevCd = new Float32Array(cap);
let vShotAge = new Float32Array(cap);
let vYaw = new Float32Array(cap);
let vAtk = new Float32Array(cap);

function ensureCap(idx: number): void {
  if (idx < cap) return;
  while (cap <= idx) cap *= 2;
  const growI = (src: Int32Array) => {
    const out = new Int32Array(cap);
    out.set(src);
    return out;
  };
  const growF = (src: Float32Array) => {
    const out = new Float32Array(cap);
    out.set(src);
    return out;
  };
  vGen = growI(vGen);
  vTarget = growI(vTarget);
  vPrevCd = growF(vPrevCd);
  vShotAge = growF(vShotAge);
  vYaw = growF(vYaw);
  vAtk = growF(vAtk);
}

/** Keeps the current zombie target while alive & in range; only switches to a noticeably closer zombie. */
function pickTarget(idx: number, x: number, z: number, range: number): number {
  const r2 = range * range;
  let best = vTarget[idx] > 0 ? zRowOf(vTarget[idx] as ZombieId, -1) : -1;
  let bestD2 = r2;
  if (best >= 0 && Z.state[best] !== ZSTATE.dying) {
    const dx = Z.x[best] - x;
    const dz = Z.z[best] - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < r2) bestD2 = d2 * SWITCH_D2_FACTOR;
    else best = -1;
  } else best = -1;
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] === ZSTATE.dying) continue;
    const dx = Z.x[i] - x;
    const dz = Z.z[i] - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  vTarget[idx] = best >= 0 ? Z.id[best] : 0;
  return best;
}

function recoilOf(key: UnitKey, age: number, rate: number): number {
  if (age > 1.2) return 0;
  if (UDEF[key].melee) return guardSwing(age, rate);
  if (key === 'firebearer') return fireThrowPhase(age, rate);
  const rise = Math.min(1, age / POSE_BLEND.recoilRise);
  const decay = key === 'sniper' ? POSE_BLEND.recoilRifle : POSE_BLEND.recoilCrossbow;
  return rise * Math.exp(-Math.max(0, age - POSE_BLEND.recoilRise) * decay);
}

function stepSlot(
  idx: number,
  tag: number,
  cd: number,
  idleYaw: number,
  wx: number,
  wz: number,
  zi: number,
  dt: number,
): number {
  if (vGen[idx] !== tag) {
    vGen[idx] = tag;
    vTarget[idx] = 0;
    vPrevCd[idx] = cd;
    vShotAge[idx] = 2;
    vYaw[idx] = idleYaw;
    vAtk[idx] = 0;
  } else {
    if (cd > REAL_SHOT_CD && cd > vPrevCd[idx] + 0.05) vShotAge[idx] = 0;
    else if (dt > 0) vShotAge[idx] = Math.min(5, vShotAge[idx] + dt);
    vPrevCd[idx] = cd;
  }
  const wantAtk = zi >= 0 || vShotAge[idx] < 0.7 ? 1 : 0;
  const goalYaw = zi >= 0 ? Math.atan2(Z.x[zi] - wx, Z.z[zi] - wz) : idleYaw;
  if (dt > 0) {
    vYaw[idx] = lerpAngle(vYaw[idx], goalYaw, 1 - Math.exp(-dt * TURN_RATE));
    const rate = wantAtk > vAtk[idx] ? POSE_BLEND.atkIn : POSE_BLEND.atkOut;
    vAtk[idx] += (wantAtk - vAtk[idx]) * (1 - Math.exp(-dt * rate));
  }
  return wantAtk;
}

function drawSlot(
  b: Building,
  i: number,
  by: number,
  crowds: Record<UnitKey, Crowd>,
  styles: Record<UnitKey, number>,
  dt: number,
  sh: number,
): void {
  const k = UNIT_KEYS[b.garU[i] as number] as UnitKey;
  const def = UDEF[k];
  const p = garrisonPerch(b.def.key, i);
  const wx = b.x + p.x;
  const wz = b.z + p.z;
  const idx = b.id * MAX_SLOTS + i;
  ensureCap(idx);
  const zi = pickTarget(idx, b.x, b.z, (def.range + GARRISON.shotRange) * sh);
  const wantAtk = stepSlot(idx, b.id * 10 + (b.garU[i] as number) + 1, b.garCd[i] as number, p.yaw, wx, wz, zi, dt);
  const cr = crowds[k];
  const m = cr.next;
  m.x = wx;
  m.y = by + p.y;
  m.z = wz;
  m.yaw = vYaw[idx];
  m.s = def.sc * PERCH_SCALE;
  m.ph = 0;
  m.mode = wantAtk ? ANIM.attack : ANIM.idle;
  m.mt = vShotAge[idx];
  m.vr = ((b.id * 7 + i * 3) % 11) / 11;
  m.r = def.tint[0];
  m.g = def.tint[1];
  m.b = def.tint[2];
  m.b0 = 0;
  m.b1 = vAtk[idx];
  m.b2 = recoilOf(k, vShotAge[idx], def.rate);
  m.b3 = styles[k];
  cr.add();
}

/** Pushes all visible garrisoned soldiers into unit-view's active Crowd buffers. */
export function garrisonRender(crowds: Record<UnitKey, Crowd>, styles: Record<UnitKey, number>, dt: number): void {
  const sh = sight();
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k] as Building;
    if (!b.alive || !b.done || !b.garN) continue;
    if (!inView(b.x, b.z, UNIT_VIEW.seen + 4)) continue;
    const by = groundY(b.x, b.z);
    for (let i = 0; i < b.garN; i++) drawSlot(b, i, by, crowds, styles, dt, sh);
  }
}
