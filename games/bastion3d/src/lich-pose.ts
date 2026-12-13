// frost knight (霜誓骑士) gaits (TSL) for figure crowdPosition: imperious dreadlord idle, heavy armored stride, the
// runeblade cleave, plus Frost Nova palm blast, Raise Dead necromancy and skyward Frost Wyrm summoning ritual.
import { clamp as numClamp } from '@wc3dev/core';
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { clamp, sin, smoothstep } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { HERO_ANIM } from './anim-mode.ts';
import {
  LICH_CAPE,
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
import { HERO_VIEW } from './data/view-units.ts';
import {
  breathe,
  castCape,
  castSwitch,
  lerpRec,
  type PoseRec,
  phases,
  poseRec,
  putRec,
  runUpper,
  simCape,
  swingPhase,
} from './pose-kit.ts';
import { blendLive, soldierWalk } from './soldier-pose.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;

function idle(vr: F): PoseRec {
  const M = LICH_MOTION;
  const t = GU.uTime.add(vr.mul(22));
  const br = sin(t.mul(M.breathHz));
  const I = poseRec(LICH_IDLE_POSE);
  breathe(I, br, M);
  I.headY = I.headY.add(sin(t.mul(M.scanHz)).mul(M.scanHead));
  I.twist = I.twist.add(sin(t.mul(M.swayHz)).mul(M.swayTwist));
  return I;
}

function march(ph: F): PoseRec {
  const W = soldierWalk(ph);
  const R = LICH_RUN_UPPER;
  const sw = sin(ph);
  runUpper(W, R, sw, 0.12, 0.06, 0.32);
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
  const ready = poseRec(LICH_READY_POSE);
  const up = lerpRec(ready, poseRec(LICH_WIND_POSE), backOut(clamp(s, 0, 1), M.overshoot));
  const down = lerpRec(up, poseRec(LICH_SLASH_POSE), backOut(clamp(s.sub(1), 0, 1), M.overshoot));
  const r = lerpRec(down, ready, smoothstep(2, 3, s));
  const coil = smoothstep(0, 1, s).mul(smoothstep(1, 1.5, s).oneMinus());
  const drive = smoothstep(1, 1.45, s).mul(smoothstep(2, 3, s).oneMinus());
  const lean = coil.mul(M.coilLean).add(drive.mul(M.driveLean));
  r.lean = r.lean.add(lean);
  r.headX = r.headX.sub(lean.mul(M.headKeep));
  r.twist = r.twist.add(coil.mul(M.coilTwist)).add(drive.mul(M.driveTwist));
  return r;
}

function sim(A: PoseAngles, anim: CrowdAnim): void {
  blendLive(A, anim, idle(anim.vr), march(anim.ph), swing(anim.b2));
  simCape(A, anim, LICH_CAPE);
}

function frostnova(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.frostnova);
  putRec(A, lerpRec(poseRec(LICH_IDLE_POSE), poseRec(LICH_NOVA_POSE), c.mul(back)));
  castCape(A, hit, mt, 0.68, 0.24, 0.28, 0.08, 14);
}

function raiseghoul(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.raiseghoul);
  putRec(A, lerpRec(poseRec(LICH_IDLE_POSE), poseRec(LICH_RAISE_POSE), c.mul(back)));
  castCape(A, hit, mt, 0.55, 0.2, 0.24, 0.08, 12);
}

function frostwyrm(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.frostwyrm);
  putRec(A, lerpRec(poseRec(LICH_IDLE_POSE), poseRec(LICH_WYRM_POSE), c.mul(back)));
  castCape(A, hit, mt, 0.9, 0.32, 0.35, 0.12, 18);
}

/** The frost knight's `crowdPosition` pose: dreadlord gaits plus Frost Nova, Raise Ghouls and Frost Wyrm ritual. */
export function lichPose(A: PoseAngles, anim: CrowdAnim): void {
  castSwitch(A, anim, sim, [
    [HERO_ANIM.frostnova, frostnova],
    [HERO_ANIM.raiseghoul, raiseghoul],
    [HERO_ANIM.frostwyrm, frostwyrm],
  ]);
}

/** Rate-scaled the runeblade melee swing phase for aBlend.z (0..3). */
export function lichSwing(st: number, cd: number, rate = 1): number {
  const r = Math.max(0.35, rate);
  const strikeT = numClamp(r * 0.2, 0.08, 0.16);
  const windT = numClamp(r * 0.44, 0.14, 0.38);
  const recoverT = numClamp(r * 0.34, 0.1, 0.3);
  return swingPhase(st, cd, strikeT, windT, recoverT);
}
