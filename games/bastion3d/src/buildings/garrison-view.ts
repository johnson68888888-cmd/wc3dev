// 3D view of garrisoned soldiers standing on their building's battlements/platforms (They Are Billions style):
// reuses unit-view's instanced Crowd meshes (zero extra draw calls, zero per-frame heap allocation) and smoothly
// tracks living zombies in range with real weapon aim & shot recoil animations.
import { lerpAngle } from '@wc3dev/core';
import type { Crowd } from '@wc3dev/figure';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
import { garrisonPerch, perchScale } from '../data/garrison-slots.ts';
import type { CrowdKey } from '../data/hero-glb.ts';
import { POSE_BLEND } from '../data/pose.ts';
import { SHOTS } from '../data/shots.ts';
import { GARRISON, UDEF, type UnitKey } from '../data/units.ts';
import { UPG } from '../data/upgrades.ts';
import { GARRISON_VIEW as GV, UNIT_VIEW } from '../data/view-units.ts';
import { inView } from '../render/in-view.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G, sight } from '../sim/game-state.ts';
import type { ZombieId } from '../sim/ids.ts';
import { fireThrowPhase } from '../units/firebearer-pose.ts';
import { guardSwing } from '../units/guard-pose.ts';
import { strikePhase } from '../units/soldier-pose.ts';
import { UNIT_KEYS } from '../units/units.ts';
import { groundY } from '../world/heights.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { BLD, type Building } from './buildings.ts';
import { garrisonAim } from './garrison-aim.ts';

/** Most soldiers any building holds: view state is indexed `b.id * MAX_SLOTS + slot`. */
const MAX_SLOTS = Math.max(
  ...Object.values(BDEF).map((d: BuildingDef) => d.garrison ?? 0),
  ...Object.values(UPG)
    .flat()
    .map((d) => d.garrison ?? 0),
);
/** Only cooldown jumps above `idleScan` count as a real shot (idle re-scan resets cd to SHOTS.idleScan). */
const REAL_SHOT_CD = SHOTS.idleScan + GV.shotCdJump;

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

/** Keeps the slot's zombie while alive & in range; only switches to a noticeably closer one (garrisonAim). */
function pickTarget(idx: number, x: number, z: number, range: number): number {
  const keep = vTarget[idx] > 0 ? zRowOf(vTarget[idx] as ZombieId, -1) : -1;
  const best = garrisonAim(x, z, range, keep);
  vTarget[idx] = best >= 0 ? Z.id[best] : 0;
  return best;
}

function recoilOf(key: UnitKey, age: number, rate: number): number {
  if (age > GV.recoilMax) return 0;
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
    vShotAge[idx] = GV.shotAgeStart;
    vYaw[idx] = idleYaw;
    vAtk[idx] = 0;
  } else {
    if (cd > REAL_SHOT_CD && cd > vPrevCd[idx] + GV.shotCdJump) vShotAge[idx] = 0;
    else if (dt > 0) vShotAge[idx] = Math.min(GV.shotAgeMax, vShotAge[idx] + dt);
    vPrevCd[idx] = cd;
  }
  const wantAtk = zi >= 0 || vShotAge[idx] < GV.aimHold ? 1 : 0;
  const goalYaw = zi >= 0 ? Math.atan2(Z.x[zi] - wx, Z.z[zi] - wz) : idleYaw;
  if (dt > 0) {
    vYaw[idx] = lerpAngle(vYaw[idx], goalYaw, 1 - Math.exp(-dt * GV.turnRate));
    const rate = wantAtk > vAtk[idx] ? POSE_BLEND.atkIn : POSE_BLEND.atkOut;
    vAtk[idx] += (wantAtk - vAtk[idx]) * (1 - Math.exp(-dt * rate));
  }
  if (zi >= 0 && vShotAge[idx] === 0) {
    vYaw[idx] = Math.atan2(Z.x[zi] - wx, Z.z[zi] - wz);
    vAtk[idx] = 1;
  }
  return wantAtk;
}

function drawSlot(
  b: Building,
  i: number,
  by: number,
  crowds: Record<CrowdKey, Crowd>,
  styles: Record<UnitKey, number>,
  dt: number,
  sh: number,
): void {
  // heroes never garrison (garrison.ts), so every garrisoned unit is a crowd figure
  const k = UNIT_KEYS[b.garU[i] as number] as CrowdKey;
  const def = UDEF[k];
  const p = garrisonPerch(b.def.key, i, b.lv);
  const wx = b.x + p.x;
  const wz = b.z + p.z;
  const idx = b.id * MAX_SLOTS + i;
  ensureCap(idx);
  const zi = pickTarget(idx, b.x, b.z, (def.range + GARRISON.shotRange) * sh);
  // Sentries scan different arcs from their own posts. Leave the feet and firing mounts fixed.
  const watch = p.yaw + Math.sin(G.time * (0.61 + 0.07 * i) + idx * 2.37) * 0.43;
  const wantAtk = stepSlot(
    idx,
    b.id * UNIT_KEYS.length + (b.garU[i] as number) + 1,
    b.garCd[i] as number,
    watch,
    wx,
    wz,
    zi,
    dt,
  );
  const cr = crowds[k];
  const m = cr.next;
  m.x = wx;
  m.y = by + p.y;
  m.z = wz;
  m.yaw = vYaw[idx];
  m.s = def.sc * perchScale(b.def.key);
  m.ph = 0;
  m.mode = wantAtk ? ANIM.attack : ANIM.idle;
  m.mt = strikePhase(vShotAge[idx], b.garCd[i] as number);
  m.vr = ((b.id * GV.vrBld + i * GV.vrSlot) % GV.vrMod) / GV.vrMod;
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
export function garrisonRender(crowds: Record<CrowdKey, Crowd>, styles: Record<UnitKey, number>, dt: number): void {
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k] as Building;
    if (!b.alive || !b.done || !b.garN) continue;
    if (!inView(b.x, b.z, UNIT_VIEW.seen + 4)) continue;
    const sh = sight(b.f);
    const by = groundY(b.x, b.z);
    for (let i = 0; i < b.garN; i++) drawSlot(b, i, by, crowds, styles, dt, sh);
  }
}
