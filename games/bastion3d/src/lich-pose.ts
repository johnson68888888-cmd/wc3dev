// frost knight (霜誓骑士) gaits (TSL) for figure crowdPosition: imperious dreadlord idle, heavy armored stride, the
// runeblade cleave, plus Frost Nova palm blast, Raise Dead necromancy and skyward Frost Wyrm summoning ritual.
import { clamp as numClamp } from '@wc3dev/core';
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { abs, clamp, float, If, mix, sin, smoothstep, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { ANIM, HERO_ANIM } from './anim-mode.ts';
import {
  LICH_IDLE_POSE,
  LICH_MOTION,
  LICH_NOVA_POSE,
  LICH_RAISE_POSE,
  LICH_READY_POSE,
  LICH_RUN_UPPER,
  LICH_SLASH_POSE,
  LICH_SWING_FEEL,
  LICH_WIND_POSE,
  LICH_WYRM_POSE,
} from './data/lich-pose.ts';
import type { WeaponPose } from './data/pose.ts';
import { HERO_VIEW } from './data/view-units.ts';
import { POSE_KEYS, type PoseRec } from './firebearer-pose.ts';
import { phases } from './hero-pose.ts';
import { blendLive, soldierWalk } from './soldier-pose.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
const Z = float(0);

function rec(t: WeaponPose): PoseRec {
  const { legSplay, ...rest } = t;
  const r = {
    legLz: float(legSplay),
    legRz: float(-legSplay),
    wpnRecoil: Z,
    hipX: Z,
    fall: Z,
    sink: Z,
  } as unknown as PoseRec;
  for (const [k, v] of Object.entries(rest)) r[k as keyof typeof rest] = float(v);
  return r;
}

function mixRec(a: PoseRec, b: PoseRec, k: F): PoseRec {
  const r = {} as PoseRec;
  for (const key of POSE_KEYS) r[key] = mix(a[key], b[key], k);
  return r;
}

function put(A: PoseAngles, r: PoseRec): void {
  for (const key of POSE_KEYS) A[key].assign(r[key]);
}

function idle(vr: F): PoseRec {
  const M = LICH_MOTION;
  const t = GU.uTime.add(vr.mul(22));
  const br = sin(t.mul(M.breathHz));
  const I = rec(LICH_IDLE_POSE);
  I.armL = I.armL.add(br.mul(M.breathArm));
  I.armR = I.armR.add(br.mul(M.breathArm));
  I.hipY = I.hipY.add(br.mul(M.breathHipY));
  I.headY = I.headY.add(sin(t.mul(M.scanHz)).mul(M.scanHead));
  I.twist = I.twist.add(sin(t.mul(M.swayHz)).mul(M.swayTwist));
  return I;
}

function march(ph: F): PoseRec {
  const W = soldierWalk(ph);
  const R = LICH_RUN_UPPER;
  const sw = sin(ph);
  W.lean = float(R.lean);
  W.headX = float(R.headX);
  W.headY = Z;
  W.armR = float(R.armR).sub(sw.mul(0.12));
  W.armRy = float(R.armRy);
  W.armRz = float(R.armRz);
  W.elbowR = float(R.elbowR).add(abs(sw).mul(0.06));
  W.armL = float(R.armL).add(sw.mul(0.32));
  W.armLy = float(R.armLy);
  W.armLz = float(R.armLz);
  W.elbowL = float(R.elbowL);
  W.wpnX = float(R.wpnX);
  W.wpnY = float(R.wpnY);
  W.wpnZ = float(R.wpnZ);
  W.twist = W.twist.add(sw.mul(LICH_MOTION.strideTwist));
  return W;
}

/** Back-eased 0..1: runs past 1 by about `c` / 10 and settles (anticipation and follow-through). */
function backOut(x: F, c: number): F {
  const u = x.sub(1);
  return u
    .mul(u)
    .mul(u.mul(c + 1).add(c))
    .add(1);
}

/** Wind-up coils past the raised pose, the strike follows through past the cleave, then a settle back to guard; the
 *  torso coils back and turns on the wind-up and drives forward through the strike (weight shift). */
function swing(s: F): PoseRec {
  const M = LICH_SWING_FEEL;
  const ready = rec(LICH_READY_POSE);
  const up = mixRec(ready, rec(LICH_WIND_POSE), backOut(clamp(s, 0, 1), M.overshoot));
  const down = mixRec(up, rec(LICH_SLASH_POSE), backOut(clamp(s.sub(1), 0, 1), M.overshoot));
  const r = mixRec(down, ready, smoothstep(2, 3, s));
  const coil = smoothstep(0, 1, s).mul(smoothstep(1, 1.5, s).oneMinus());
  const drive = smoothstep(1, 1.45, s).mul(smoothstep(2, 3, s).oneMinus());
  const lean = coil.mul(M.coilLean).add(drive.mul(M.driveLean));
  r.lean = r.lean.add(lean);
  r.headX = r.headX.sub(lean.mul(M.headKeep));
  r.twist = r.twist.add(coil.mul(M.coilTwist)).add(drive.mul(M.driveTwist));
  return r;
}

function lichCape(A: PoseAngles, { ph, mode, mt, vr, b0, b1, b2 }: CrowdAnim): void {
  const t = GU.uTime.add(vr.mul(18));
  const walk = clamp(b0, 0, 1);
  const atk = clamp(b1, 0, 1).mul(smoothstep(1, 2, b2));
  const rest = sin(t.mul(1.2)).mul(0.05).add(0.11);
  const stride = abs(sin(ph)).mul(0.11).add(0.42);
  const dead = step(ANIM.die - 0.5, mode).mul(step(mode, ANIM.die + 0.5));
  const cape = mix(rest, stride, walk).add(atk.mul(0.35));
  A.cape.assign(mix(cape, clamp(mt.mul(2), 0, 1).mul(-0.55), dead));
  A.capeWave.assign(mix(float(0.06), float(0.17), walk).add(atk.mul(0.18)));
  A.capePh.assign(t.mul(2.2).add(ph.mul(walk)));
}

function sim(A: PoseAngles, anim: CrowdAnim): void {
  blendLive(A, anim, idle(anim.vr), march(anim.ph), swing(anim.b2));
  lichCape(A, anim);
}

function frostnova(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.frostnova);
  put(A, mixRec(rec(LICH_IDLE_POSE), rec(LICH_NOVA_POSE), c.mul(back)));
  A.cape.assign(hit.mul(0.68).add(0.24));
  A.capeWave.assign(hit.mul(0.28).add(0.08));
  A.capePh.assign(mt.mul(14));
}

function raiseghoul(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.raiseghoul);
  put(A, mixRec(rec(LICH_IDLE_POSE), rec(LICH_RAISE_POSE), c.mul(back)));
  A.cape.assign(hit.mul(0.55).add(0.2));
  A.capeWave.assign(hit.mul(0.24).add(0.08));
  A.capePh.assign(mt.mul(12));
}

function frostwyrm(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.frostwyrm);
  put(A, mixRec(rec(LICH_IDLE_POSE), rec(LICH_WYRM_POSE), c.mul(back)));
  A.cape.assign(hit.mul(0.9).add(0.32));
  A.capeWave.assign(hit.mul(0.35).add(0.12));
  A.capePh.assign(mt.mul(18));
}

/** The frost knight's `crowdPosition` pose: dreadlord gaits plus Frost Nova, Raise Ghouls and Frost Wyrm ritual. */
export function lichPose(A: PoseAngles, anim: CrowdAnim): void {
  If(anim.mode.lessThan(HERO_ANIM.frostnova - 0.5), () => sim(A, anim))
    .ElseIf(anim.mode.lessThan(HERO_ANIM.frostnova + 0.5), () => frostnova(A, anim.mt))
    .ElseIf(anim.mode.lessThan(HERO_ANIM.raiseghoul + 0.5), () => raiseghoul(A, anim.mt))
    .Else(() => frostwyrm(A, anim.mt));
}

/** Rate-scaled the runeblade melee swing phase for aBlend.z (0..3). */
export function lichSwing(st: number, cd: number, rate = 1): number {
  const r = Math.max(0.35, rate);
  const strikeT = numClamp(r * 0.2, 0.08, 0.16);
  const windT = numClamp(r * 0.44, 0.14, 0.38);
  const recoverT = numClamp(r * 0.34, 0.1, 0.3);
  if (st < strikeT) return 1 + st / strikeT;
  if (cd < windT) return 1 - cd / windT;
  if (st < strikeT + recoverT) return 2 + (st - strikeT) / recoverT;
  return 0;
}
