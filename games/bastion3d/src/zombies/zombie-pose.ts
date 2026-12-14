// Zombie GPU gaits (TSL): 5 distinct walk archetypes (shamble, sprint, heavy lumber, bloat waddle, ram march),
// 5 attack animations (zombie-attack-pose.ts), idle sway, death fall, hit flinch and burn/stun posture overlays.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { cos, float, fract, If, max, mix, sin, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import {
  RUNNER_RUN,
  RUNNER_UPPER,
  ZOMBIE_BLOAT_WALK,
  ZOMBIE_FALL,
  ZOMBIE_FLINCH,
  ZOMBIE_HEAVY_WALK,
  ZOMBIE_IDLE,
  ZOMBIE_RAM_WALK,
  ZOMBIE_SHAMBLE,
  ZOMBIE_STATUS_FX,
  ZOMBIE_WALK,
  ZSTATUS_POSE,
  ZSTYLE,
} from '../data/zombie-pose.ts';
import { deathFall, type FallKey } from '../render/death-fall.ts';
import { gaitBob, gaitKnee, gaitLeg } from '../render/gait.ts';
import { GU } from '../render/uniforms.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { zombieAttack } from './zombie-attack-pose.ts';

type F = THREE.Node<'float'>;

/** Legs of a gait table; `stiffR` (0..1) keeps the right knee from folding (a dragged, limping leg). */
function legs(A: PoseAngles, ph: F, G: typeof ZOMBIE_WALK | typeof RUNNER_RUN, stiffR: F | number): void {
  const pR = ph.add(Math.PI);
  A.legL.assign(gaitLeg(ph, G));
  A.legR.assign(gaitLeg(pR, G));
  A.kneeL.assign(gaitKnee(ph, G));
  const kR = gaitKnee(pR, G);
  A.kneeR.assign(mix(kR, float(G.kneeMin).add(kR.sub(G.kneeMin).mul(ZOMBIE_SHAMBLE.limpKnee)), stiffR));
  A.hipY.assign(gaitBob(ph, G));
}

/** Walker shamble: arms reach ahead and sway loosely out of step, head lolls, some walkers limp. */
function shamble(A: PoseAngles, ph: F, vr: F): void {
  const S = ZOMBIE_SHAMBLE;
  const limp = step(S.limpVr, vr);
  legs(A, ph, ZOMBIE_WALK, limp);
  const s = sin(ph);
  const slow = ph.mul(0.5).add(vr.mul(6));
  A.armL.assign(sin(slow).mul(S.armSway).add(s.mul(S.armStep)).add(S.armL));
  A.armR.assign(sin(slow.add(1.7)).mul(S.armSway).sub(s.mul(S.armStep)).add(S.armR));
  A.armLz.assign(S.armSplay);
  A.armRz.assign(-S.armSplay);
  A.elbowL.assign(sin(slow.add(0.6)).mul(S.elbowSway).add(S.elbow));
  A.elbowR.assign(sin(slow.add(2.3)).mul(S.elbowSway).add(S.elbow));
  A.lean.assign(cos(ph.mul(2)).mul(S.leanBob).add(S.lean));
  A.roll.assign(s.mul(limp.mul(S.limpRoll).add(S.roll)));
  A.twist.assign(s.mul(S.twist));
  A.hipX.assign(s.mul(S.hipSway));
  A.headX.assign(
    sin(ph.mul(0.37).add(vr.mul(9)))
      .mul(S.headNod)
      .add(S.headX),
  );
  A.headY.assign(sin(slow.add(vr.mul(4))).mul(S.headLoll));
}

/** Runner / elite sprint: hunched low, arms pumping hard with bent elbows. */
function sprint(A: PoseAngles, ph: F): void {
  const U = RUNNER_UPPER;
  legs(A, ph, RUNNER_RUN, 0);
  const s = sin(ph);
  A.armL.assign(s.mul(U.armPump).add(U.arm));
  A.armR.assign(s.mul(-U.armPump).add(U.arm));
  A.elbowL.assign(s.mul(U.elbowPump).add(U.elbow));
  A.elbowR.assign(s.mul(-U.elbowPump).add(U.elbow));
  A.lean.assign(U.lean);
  A.roll.assign(s.mul(U.roll));
  A.twist.assign(s.mul(U.twist));
  A.headX.assign(U.headX);
}

/** Fatty / butcher / champion lumbering stomp: heavy side-to-side sway and low swinging weighty arms. */
function heavyWalk(A: PoseAngles, ph: F): void {
  const H = ZOMBIE_HEAVY_WALK;
  legs(A, ph, ZOMBIE_WALK, 0);
  const s = sin(ph);
  A.armL.assign(s.mul(H.armSwing).add(H.armL));
  A.armR.assign(s.mul(-H.armSwing).add(H.armR));
  A.armLz.assign(H.armSplay);
  A.armRz.assign(-H.armSplay);
  A.elbowL.assign(H.elbow);
  A.elbowR.assign(H.elbow);
  A.lean.assign(H.lean);
  A.roll.assign(s.mul(H.roll));
  A.twist.assign(s.mul(H.twist));
  A.hipX.assign(s.mul(H.hipSway));
  A.headX.assign(H.headX);
}

/** Bloater top-heavy waddle: leans back counterbalancing its huge toxic sac, arms flared wide. */
function bloatWalk(A: PoseAngles, ph: F, vr: F): void {
  const B = ZOMBIE_BLOAT_WALK;
  legs(A, ph, ZOMBIE_WALK, 0);
  const s = sin(ph);
  const sway = sin(ph.mul(0.5).add(vr.mul(5)));
  A.armL.assign(sway.mul(B.armSway).add(B.armL));
  A.armR.assign(sway.mul(-B.armSway).add(B.armR));
  A.armLz.assign(B.armSplay);
  A.armRz.assign(-B.armSplay);
  A.elbowL.assign(B.elbow);
  A.elbowR.assign(B.elbow);
  A.lean.assign(B.lean);
  A.roll.assign(s.mul(B.roll));
  A.twist.assign(s.mul(B.twist));
  A.hipX.assign(s.mul(B.hipSway));
  A.headX.assign(B.headX);
}

/** Ram siege march: forward braced lean cradling the spiked battering ram straight ahead (+z). */
function ramWalk(A: PoseAngles, ph: F): void {
  const R = ZOMBIE_RAM_WALK;
  legs(A, ph, ZOMBIE_WALK, 0);
  const s = sin(ph);
  A.armR.assign(float(R.armR).add(s.mul(0.06)));
  A.elbowR.assign(R.elbowR);
  A.wpnX.assign(R.wpnX);
  A.armL.assign(float(R.armL).sub(s.mul(0.06)));
  A.armLy.assign(R.armLy);
  A.elbowL.assign(R.elbowL);
  A.lean.assign(R.lean);
  A.roll.assign(s.mul(R.roll));
  A.twist.assign(float(R.twist).add(s.mul(0.07)));
  A.hipX.assign(s.mul(R.hipSway));
  A.headX.assign(R.headX);
}

/** Dispatches the walk gait by ZSTYLE (fallback to runner uniform when style is unset in legacy callers). */
function walkByStyle(A: PoseAngles, style: F, ph: F, vr: F): void {
  If(style.lessThan(ZSTYLE.walker + 0.5), () => shamble(A, ph, vr))
    .ElseIf(style.lessThan(ZSTYLE.runner + 0.5), () => sprint(A, ph))
    .ElseIf(style.lessThan(ZSTYLE.heavy + 0.5), () => heavyWalk(A, ph))
    .ElseIf(style.lessThan(ZSTYLE.bloat + 0.5), () => bloatWalk(A, ph, vr))
    .Else(() => ramWalk(A, ph));
}

/** Death fall, backward or face down (picked per zombie from vr). */
function fall(A: PoseAngles, mt: F, vr: F): void {
  const P = deathFall(mt, step(0.5, fract(vr.mul(7))), ZOMBIE_FALL);
  for (const k of Object.keys(P) as FallKey[]) A[k].assign(P[k]);
}

function idle(A: PoseAngles, style: F, vr: F): void {
  const I = ZOMBIE_IDLE;
  const t = GU.uTime.add(vr.mul(20));
  const sh = sin(t.mul(0.45).add(vr.mul(7)));
  const isRam = step(ZSTYLE.ram - 0.5, style);
  A.lean.assign(sin(t.mul(1.1)).mul(I.leanSway).add(I.lean));
  A.headX.assign(sin(t.mul(0.7)).mul(I.headNod).add(I.headX));
  A.headY.assign(sin(t.mul(0.31).add(vr.mul(5))).mul(I.headLoll));
  A.armL.assign(mix(sin(t.mul(0.9)).mul(I.armSway).add(I.arm), float(ZOMBIE_RAM_WALK.armL), isRam));
  A.armR.assign(mix(sin(t.mul(0.8).add(1)).mul(I.armSway).add(I.arm), float(ZOMBIE_RAM_WALK.armR), isRam));
  A.armLy.assign(isRam.mul(ZOMBIE_RAM_WALK.armLy));
  A.elbowL.assign(mix(sin(t.mul(0.9).add(0.7)).mul(I.elbowSway).add(I.elbow), float(ZOMBIE_RAM_WALK.elbowL), isRam));
  A.elbowR.assign(mix(sin(t.mul(0.8).add(1.9)).mul(I.elbowSway).add(I.elbow), float(ZOMBIE_RAM_WALK.elbowR), isRam));
  A.wpnX.assign(isRam.mul(ZOMBIE_RAM_WALK.wpnX));
  A.kneeL.assign(max(sh, 0).mul(I.shiftKnee).add(I.knee));
  A.kneeR.assign(max(sh.negate(), 0).mul(I.shiftKnee).add(I.knee));
  A.hipX.assign(sh.mul(I.shiftHip));
  A.roll.assign(sin(t.mul(0.5)).mul(I.roll));
}

/** Recoil from a hit plus live burning-panic arm flail or stun wobble (`b2`: ZSTATUS_POSE). */
function overlays(A: PoseAngles, h: F, status: F, mode: F, vr: F): void {
  const K = ZOMBIE_FLINCH;
  const e = h.mul(h);
  A.lean.addAssign(e.mul(K.lean));
  A.headX.addAssign(e.mul(K.headX));
  A.armL.addAssign(e.mul(K.arm));
  A.armR.addAssign(e.mul(K.arm));
  A.elbowL.addAssign(e.mul(K.elbow));
  A.elbowR.addAssign(e.mul(K.elbow));
  A.twist.addAssign(e.mul(vr.sub(0.5).sign().mul(K.twist)));
  A.kneeL.addAssign(e.mul(K.knee));
  A.kneeR.addAssign(e.mul(K.knee));
  const alive = step(ANIM.die - 0.5, mode)
    .mul(step(mode, ANIM.die + 0.5))
    .oneMinus();
  const S = ZOMBIE_STATUS_FX;
  const burn = step(ZSTATUS_POSE.burn - 0.5, status)
    .mul(step(status, ZSTATUS_POSE.burn + 0.5))
    .mul(alive);
  const stun = step(ZSTATUS_POSE.stun - 0.5, status).mul(alive);
  const tb = GU.uTime.mul(S.burnHz).add(vr.mul(18));
  A.armL.addAssign(sin(tb).mul(S.burnArm).sub(0.4).mul(burn));
  A.armR.addAssign(sin(tb.add(2.4)).mul(S.burnArm).sub(0.4).mul(burn));
  A.armLz.addAssign(burn.mul(S.burnSplay));
  A.armRz.subAssign(burn.mul(S.burnSplay));
  A.headY.addAssign(sin(tb.mul(0.8)).mul(S.burnHead).mul(burn));
  const ts = GU.uTime.mul(S.stunHz).add(vr.mul(12));
  A.lean.addAssign(stun.mul(S.stunLean));
  A.headX.addAssign(stun.mul(S.stunHead));
  A.roll.addAssign(sin(ts).mul(S.stunRoll).mul(stun));
}

/** The zombie `crowdPosition` pose by mode + ZSTYLE (`b1`) + status cue (`b2`) + hit flinch (`b0`). */
export function zombiePose(A: PoseAngles, { ph, mode, mt, vr, b0, b1, b2 }: CrowdAnim, runner: F, atk: F): void {
  const style = max(b1, runner);
  If(mode.lessThan(ANIM.move + 0.5), () => walkByStyle(A, style, ph, vr))
    .ElseIf(mode.lessThan(ANIM.attack + 0.5), () => zombieAttack(A, style, atk, mt, vr))
    .ElseIf(mode.lessThan(ANIM.die + 0.5), () => fall(A, mt, vr))
    .Else(() => idle(A, style, vr));
  overlays(A, b0, b2, mode, vr);
}
