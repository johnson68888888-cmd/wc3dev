// Blademaster (烈刃剑圣) gaits (TSL) for figure crowdPosition: poised kenjutsu idle with head scan, forward-leaning
// blade-trailed sprint, rate-scaled diagonal kesagiri cleave, plus Windwalk, Dash and sustained Bladestorm whirlwind.
import { clamp as numClamp } from '@wc3dev/core';
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { abs, clamp, float, If, mix, sin, smoothstep, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { ANIM, HERO_ANIM } from './anim-mode.ts';
import {
  BLADE_DASH_POSE,
  BLADE_IDLE_POSE,
  BLADE_MOTION,
  BLADE_READY_POSE,
  BLADE_RUN_UPPER,
  BLADE_SLASH_POSE,
  BLADE_STORM_POSE,
  BLADE_WIND_POSE,
  BLADE_WINDWALK_POSE,
} from './data/blade-pose.ts';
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

/** Living kenjutsu idle: rhythmic breathing in hips & arms plus calm battlefield head scan. */
function idle(vr: F): PoseRec {
  const M = BLADE_MOTION;
  const t = GU.uTime.add(vr.mul(24));
  const br = sin(t.mul(M.breathHz));
  const I = rec(BLADE_IDLE_POSE);
  I.armL = I.armL.add(br.mul(M.breathArm));
  I.armR = I.armR.add(br.mul(M.breathArm));
  I.hipY = I.hipY.add(br.mul(M.breathHipY));
  I.headY = I.headY.add(sin(t.mul(M.scanHz)).mul(M.scanHead));
  return I;
}

/** Athletic samurai sprint: deep forward lean, Odachi trailing behind right hip, left arm pumping. */
function run(ph: F): PoseRec {
  const W = soldierWalk(ph);
  const R = BLADE_RUN_UPPER;
  const sw = sin(ph);
  W.lean = float(R.lean);
  W.headX = float(R.headX);
  W.headY = Z;
  W.armR = float(R.armR).sub(sw.mul(0.14));
  W.armRy = float(R.armRy);
  W.armRz = float(R.armRz);
  W.elbowR = float(R.elbowR).add(abs(sw).mul(0.08));
  W.armL = float(R.armL).add(sw.mul(0.45));
  W.armLy = float(R.armLy);
  W.armLz = float(R.armLz);
  W.elbowL = float(R.elbowL);
  W.wpnX = float(R.wpnX);
  W.wpnY = float(R.wpnY);
  W.wpnZ = float(R.wpnZ);
  W.twist = W.twist.mul(1.15);
  return W;
}

/** Diagonal kesagiri sword cleave across phase s (0..1 wind-up, 1..2 explosive slash, 2..3 smooth recovery). */
function swing(s: F): PoseRec {
  const ready = rec(BLADE_READY_POSE);
  const up = mixRec(ready, rec(BLADE_WIND_POSE), smoothstep(0, 1, s));
  const down = mixRec(up, rec(BLADE_SLASH_POSE), smoothstep(1, 2, s));
  return mixRec(down, ready, smoothstep(2, 3, s));
}

/** Crimson war-sash motion (PART.cape): gentle rest ripple, dramatic sprint stream, strike whip, slack on death. */
function bladeSash(A: PoseAngles, { ph, mode, mt, vr, b0, b1, b2 }: CrowdAnim): void {
  const t = GU.uTime.add(vr.mul(20));
  const walk = clamp(b0, 0, 1);
  const atk = clamp(b1, 0, 1).mul(smoothstep(1, 2, b2));
  const rest = sin(t.mul(1.1)).mul(0.045).add(0.08);
  const sprint = abs(sin(ph)).mul(0.12).add(0.48);
  const dead = step(ANIM.die - 0.5, mode).mul(step(mode, ANIM.die + 0.5));
  const cape = mix(rest, sprint, walk).add(atk.mul(0.42));
  A.cape.assign(mix(cape, clamp(mt.mul(2.2), 0, 1).mul(-0.55), dead));
  A.capeWave.assign(mix(float(0.05), float(0.18), walk).add(atk.mul(0.2)));
  A.capePh.assign(t.mul(2.4).add(ph.mul(walk)));
}

function sim(A: PoseAngles, anim: CrowdAnim): void {
  blendLive(A, anim, idle(anim.vr), run(anim.ph), swing(anim.b2));
  bladeSash(A, anim);
}

/** 疾风步: snaps into a crouched shinobi vanish stance as phantom mist flares. */
function windwalk(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.windwalk);
  const P = mixRec(rec(BLADE_IDLE_POSE), rec(BLADE_WINDWALK_POSE), c.mul(back));
  put(A, P);
  A.cape.assign(hit.mul(0.75).add(0.24));
  A.capeWave.assign(hit.mul(0.32).add(0.08));
  A.capePh.assign(mt.mul(16));
}

/** 烈刃突袭: explosive iaijutsu lunge with horizontal Odachi sweep. */
function dash(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.dash);
  const P = mixRec(rec(BLADE_WIND_POSE), rec(BLADE_DASH_POSE), c);
  put(A, mixRec(rec(BLADE_IDLE_POSE), P, back));
  A.cape.assign(hit.mul(0.95).add(0.38));
  A.capeWave.assign(hit.mul(0.38).add(0.12));
  A.capePh.assign(mt.mul(22));
}

/** 剑刃风暴: sustained low whirlwind crouch with Odachi extended horizontally and sash flying outward. */
function bladestorm(A: PoseAngles, mt: F): void {
  const P = rec(BLADE_STORM_POSE);
  const pulse = sin(mt.mul(14)).mul(0.06);
  P.armRz = P.armRz.add(pulse);
  P.lean = P.lean.add(pulse.mul(0.4));
  put(A, P);
  A.cape.assign(float(0.95).add(sin(mt.mul(20)).mul(0.12)));
  A.capeWave.assign(0.42);
  A.capePh.assign(mt.mul(28));
}

/** The blademaster's `crowdPosition` pose: kenjutsu sim gaits plus Windwalk, Dash and sustained Bladestorm. */
export function bladePose(A: PoseAngles, anim: CrowdAnim): void {
  If(anim.mode.lessThan(HERO_ANIM.windwalk - 0.5), () => sim(A, anim))
    .ElseIf(anim.mode.lessThan(HERO_ANIM.windwalk + 0.5), () => windwalk(A, anim.mt))
    .ElseIf(anim.mode.lessThan(HERO_ANIM.dash + 0.5), () => dash(A, anim.mt))
    .Else(() => bladestorm(A, anim.mt));
}

/** Rate-scaled melee swing phase for aBlend.z (0..3): stays crisp and continuous even under bloodlust / haste buffs. */
export function bladeSwing(st: number, cd: number, rate = 0.82): number {
  const r = Math.max(0.28, rate);
  const strikeT = numClamp(r * 0.18, 0.06, 0.13);
  const windT = numClamp(r * 0.42, 0.12, 0.34);
  const recoverT = numClamp(r * 0.34, 0.1, 0.28);
  if (st < strikeT) return 1 + st / strikeT;
  if (cd < windT) return 1 - cd / windT;
  if (st < strikeT + recoverT) return 2 + (st - strikeT) / recoverT;
  return 0;
}
