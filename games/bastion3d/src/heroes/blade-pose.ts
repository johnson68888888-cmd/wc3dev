// Blademaster (烈刃剑圣) gaits (TSL) for figure crowdPosition: poised kenjutsu idle with head scan, forward-leaning
// blade-trailed sprint, rate-scaled diagonal kesagiri cleave, plus Windwalk, Dash and sustained Bladestorm whirlwind.
import { clamp as numClamp } from '@wc3dev/core';
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { float, sin } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import {
  BLADE_DASH_POSE,
  BLADE_IDLE_POSE,
  BLADE_MOTION,
  BLADE_READY_POSE,
  BLADE_RUN_UPPER,
  BLADE_SASH,
  BLADE_SLASH_POSE,
  BLADE_STORM_POSE,
  BLADE_WIND_POSE,
  BLADE_WINDWALK_POSE,
} from '../data/blade-pose.ts';
import { HERO_VIEW } from '../data/view-units.ts';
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
  swingRec,
} from '../render/pose-kit.ts';
import { GU } from '../render/uniforms.ts';
import { HERO_ANIM } from '../sim/anim-mode.ts';
import { blendLive, soldierWalk } from '../units/soldier-pose.ts';

type F = THREE.Node<'float'>;

/** Living kenjutsu idle: rhythmic breathing in hips & arms plus calm battlefield head scan. */
function idle(vr: F): PoseRec {
  const M = BLADE_MOTION;
  const t = GU.uTime.add(vr.mul(24));
  const br = sin(t.mul(M.breathHz));
  const I = poseRec(BLADE_IDLE_POSE);
  breathe(I, br, M);
  I.headY = I.headY.add(sin(t.mul(M.scanHz)).mul(M.scanHead));
  return I;
}

/** Athletic samurai sprint: deep forward lean, Odachi trailing behind right hip, left arm pumping. */
function run(ph: F): PoseRec {
  const W = soldierWalk(ph);
  const R = BLADE_RUN_UPPER;
  const sw = sin(ph);
  runUpper(W, R, sw, 0.14, 0.08, 0.45);
  W.twist = W.twist.mul(1.15);
  return W;
}

/** Diagonal kesagiri sword cleave across phase s (0..1 wind-up, 1..2 explosive slash, 2..3 smooth recovery). */
function swing(s: F): PoseRec {
  return swingRec(poseRec(BLADE_READY_POSE), poseRec(BLADE_WIND_POSE), poseRec(BLADE_SLASH_POSE), s);
}

function sim(A: PoseAngles, anim: CrowdAnim): void {
  blendLive(A, anim, idle(anim.vr), run(anim.ph), swing(anim.b2));
  simCape(A, anim, BLADE_SASH);
}

/** 疾风步: snaps into a crouched shinobi vanish stance as phantom mist flares. */
function windwalk(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.windwalk);
  const P = lerpRec(poseRec(BLADE_IDLE_POSE), poseRec(BLADE_WINDWALK_POSE), c.mul(back));
  putRec(A, P);
  castCape(A, hit, mt, 0.75, 0.24, 0.32, 0.08, 16);
}

/** 烈刃突袭: explosive iaijutsu lunge with horizontal Odachi sweep. */
function dash(A: PoseAngles, mt: F): void {
  const { c, rec: hit, back } = phases(mt, HERO_VIEW.cast.dash);
  const P = lerpRec(poseRec(BLADE_WIND_POSE), poseRec(BLADE_DASH_POSE), c);
  putRec(A, lerpRec(poseRec(BLADE_IDLE_POSE), P, back));
  castCape(A, hit, mt, 0.95, 0.38, 0.38, 0.12, 22);
}

/** 剑刃风暴: sustained low whirlwind crouch with Odachi extended horizontally and sash flying outward. */
function bladestorm(A: PoseAngles, mt: F): void {
  const P = poseRec(BLADE_STORM_POSE);
  const pulse = sin(mt.mul(14)).mul(0.06);
  P.armRz = P.armRz.add(pulse);
  P.lean = P.lean.add(pulse.mul(0.4));
  putRec(A, P);
  A.cape.assign(float(0.95).add(sin(mt.mul(20)).mul(0.12)));
  A.capeWave.assign(0.42);
  A.capePh.assign(mt.mul(28));
}

/** The blademaster's `crowdPosition` pose: kenjutsu sim gaits plus Windwalk, Dash and sustained Bladestorm. */
export function bladePose(A: PoseAngles, anim: CrowdAnim): void {
  castSwitch(A, anim, sim, [
    [HERO_ANIM.windwalk, windwalk],
    [HERO_ANIM.dash, dash],
    [HERO_ANIM.bladestorm, bladestorm],
  ]);
}

/** Rate-scaled melee swing phase for aBlend.z (0..3): stays crisp and continuous even under bloodlust / haste buffs. */
export function bladeSwing(st: number, cd: number, rate = 0.82): number {
  const r = Math.max(0.28, rate);
  const strikeT = numClamp(r * 0.18, 0.06, 0.13);
  const windT = numClamp(r * 0.42, 0.12, 0.34);
  const recoverT = numClamp(r * 0.34, 0.1, 0.28);
  return swingPhase(st, cd, strikeT, windT, recoverT);
}
