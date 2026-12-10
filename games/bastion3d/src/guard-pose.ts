// Iron guard (铸铁守卫) gaits (TSL) for figure crowdPosition: shield-up idle, the march with shield and hammer held, the
// melee swing (phase in aBlend.z, see guardSwing), the soldiers' death and flinch, and the casts 震地 / 盾墙 / 不屈.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { abs, clamp, float, If, mix, sin, smoothstep, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { ANIM, HERO_ANIM } from './anim-mode.ts';
import { FOOTMAN_SLASH_POSE, FOOTMAN_WIND_POSE } from './data/firebearer-pose.ts';
import {
  GUARD_BULWARK_POSE,
  GUARD_HIT_POSE,
  GUARD_IDLE_POSE,
  GUARD_MOTION,
  GUARD_READY_POSE,
  GUARD_STOMP_POSE,
  GUARD_TOP_POSE,
  GUARD_UNBOWED_POSE,
} from './data/hero-pose.ts';
import type { WeaponPose } from './data/pose.ts';
import { HERO_VIEW } from './data/view-units.ts';
import { POSE_KEYS, type PoseRec } from './firebearer-pose.ts';
import { phases } from './hero-pose.ts';
import { blendLive, CARRY, soldierWalk } from './soldier-pose.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
const Z = float(0);

/** Constant pose record of table t. */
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

/** Shield-up rest with slow breathing in the arms and hips. */
function idle(vr: F): PoseRec {
  const M = GUARD_MOTION;
  const br = sin(GU.uTime.add(vr.mul(24)).mul(M.breathHz));
  const I = rec(GUARD_IDLE_POSE);
  I.armL = I.armL.add(br.mul(M.breathArm));
  I.armR = I.armR.add(br.mul(M.breathArm));
  I.hipY = I.hipY.add(br.mul(M.breathHipY));
  return I;
}

/** Melee swing by phase s: iron hero performs an overhead hammer slam; guardsman does a sword slash + shield thrust. */
function swing(s: F, footman: F): PoseRec {
  const ready = rec(GUARD_READY_POSE);
  const top = mixRec(rec(GUARD_TOP_POSE), rec(FOOTMAN_WIND_POSE), footman);
  const hit = mixRec(rec(GUARD_HIT_POSE), rec(FOOTMAN_SLASH_POSE), footman);
  const up = mixRec(ready, top, smoothstep(0, 1, s));
  const down = mixRec(up, hit, smoothstep(1, 2, s));
  return mixRec(down, ready, smoothstep(2, 3, s));
}

/** Hero forge-cape motion for 铸铁守卫: slow rest sway, march billow, strike whip, slack on death. */
function guardCape(A: PoseAngles, { ph, mode, mt, vr, b0, b1, b2 }: CrowdAnim): void {
  const t = GU.uTime.add(vr.mul(20));
  const walk = clamp(b0, 0, 1);
  const atk = clamp(b1, 0, 1).mul(smoothstep(1, 2, b2));
  const rest = sin(t.mul(0.9)).mul(0.035).add(0.06);
  const march = abs(sin(ph)).mul(0.09).add(0.32);
  const dead = step(ANIM.die - 0.5, mode).mul(step(mode, ANIM.die + 0.5));
  const cape = mix(rest, march, walk).add(atk.mul(0.32));
  A.cape.assign(mix(cape, clamp(mt.mul(2.2), 0, 1).mul(-0.6), dead));
  A.capeWave.assign(mix(float(0.04), float(0.13), walk).add(atk.mul(0.14)));
  A.capePh.assign(t.mul(1.8).add(ph.mul(walk)));
}

/** Sim modes: idle / athletic march (shield & weapon bob with stride) / distinct swing / death + hero cape. */
function sim(A: PoseAngles, anim: CrowdAnim): void {
  const footman = step(3.5, anim.b3);
  const I = idle(anim.vr);
  const W = soldierWalk(anim.ph);
  const sway = sin(anim.ph);
  for (const k of CARRY) W[k] = I[k];
  W.armL = I.armL.add(sway.mul(0.085));
  W.armR = I.armR.sub(sway.mul(0.11));
  W.twist = W.twist.mul(0.65);
  blendLive(A, anim, I, W, swing(anim.b2, footman));
  guardCape(A, anim);
}

/** 震地: heaves the hammer over the shoulder, slams it into the ground at the release, rises back to rest. */
function stomp(A: PoseAngles, mt: F): void {
  const D = HERO_VIEW.cast.stomp;
  const k = D.release * GUARD_MOTION.stompRaise;
  const { rec: hit, back } = phases(mt, D);
  const up = mixRec(rec(GUARD_READY_POSE), rec(GUARD_TOP_POSE), smoothstep(0, k, mt));
  const P = mixRec(rec(GUARD_IDLE_POSE), mixRec(up, rec(GUARD_STOMP_POSE), smoothstep(k, D.release, mt)), back);
  P.lean = P.lean.add(hit.mul(GUARD_MOTION.shake));
  put(A, P);
  A.cape.assign(hit.mul(0.75).add(0.15));
  A.capeWave.assign(hit.mul(0.3).add(0.05));
  A.capePh.assign(mt.mul(12));
}

/** 盾墙: braces behind the shield and punches it forward at the release. */
function bulwark(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.bulwark);
  const P = mixRec(rec(GUARD_IDLE_POSE), rec(GUARD_BULWARK_POSE), c.mul(back));
  P.armL = P.armL.sub(hit.mul(GUARD_MOTION.shake * 2));
  put(A, P);
  A.cape.assign(hit.mul(0.5).add(0.12));
  A.capeWave.assign(hit.mul(0.22).add(0.04));
  A.capePh.assign(mt.mul(10));
}

/** 不屈: thrusts the hammer to the sky, head up, the arm shaking with the release. */
function unbowed(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.unbowed);
  const P = mixRec(rec(GUARD_IDLE_POSE), rec(GUARD_UNBOWED_POSE), c.mul(back));
  P.armR = P.armR.add(hit.mul(GUARD_MOTION.shake));
  P.headX = P.headX.sub(hit.mul(GUARD_MOTION.shake));
  put(A, P);
  A.cape.assign(hit.mul(0.85).add(0.25));
  A.capeWave.assign(hit.mul(0.35).add(0.06));
  A.capePh.assign(mt.mul(14));
}

/** The iron guard's `crowdPosition` pose: the sim modes, then its view-only casts (hero-view.ts). */
export function guardPose(A: PoseAngles, anim: CrowdAnim): void {
  If(anim.mode.lessThan(HERO_ANIM.stomp - 0.5), () => sim(A, anim))
    .ElseIf(anim.mode.lessThan(HERO_ANIM.stomp + 0.5), () => stomp(A, anim.mt))
    .ElseIf(anim.mode.lessThan(HERO_ANIM.bulwark + 0.5), () => bulwark(A, anim.mt))
    .Else(() => unbowed(A, anim.mt));
}

/** Swing phase for aBlend.z (swing above) from the sim's blow clock: st s since the last blow landed, cd s until
 *  the next may land. Strike then recovery after a blow, the wind-up over the last windT s of the cooldown. */
export function guardSwing(st: number, cd: number): number {
  const M = GUARD_MOTION;
  if (st < M.strikeT) return 1 + st / M.strikeT;
  if (cd < M.windT) return 1 - cd / M.windT;
  if (st < M.strikeT + M.recoverT) return 2 + (st - M.strikeT) / M.recoverT;
  return 0;
}
