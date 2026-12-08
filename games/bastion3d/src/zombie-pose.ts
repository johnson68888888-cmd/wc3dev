// Zombie GPU gaits (TSL): limping shamble, runner sprint, claw swipe with elbow snap, idle sway, fall, hit flinch.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { clamp, cos, float, fract, If, max, mix, sin, smoothstep, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { ANIM } from './anim-mode.ts';
import { CORPSE_SINK } from './data/view.ts';
import {
  RUNNER_RUN,
  RUNNER_UPPER,
  ZOMBIE_FLINCH,
  ZOMBIE_IDLE,
  ZOMBIE_SHAMBLE,
  ZOMBIE_SWIPE,
  ZOMBIE_WALK,
} from './data/zombie-pose.ts';
import { gaitBob, gaitKnee, gaitLeg } from './gait.ts';
import { GU } from './uniforms.ts';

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

/** Walker / fatty shamble: arms reach ahead and sway loosely out of step, the head lolls, some zombies limp. */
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

/** Runner sprint: hunched, arms pumping against the legs with bent elbows. */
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

/** One arm of the swipe at cycle point u: raised with a folded elbow, slashed down with the elbow snapping straight. */
function swipeArm(u: F): { arm: F; elbow: F } {
  const W = ZOMBIE_SWIPE;
  const up = smoothstep(0, W.windEnd, u);
  const dn = smoothstep(W.windEnd, W.hitEnd, u);
  const rec = smoothstep(W.recStart, 1, u);
  const arm = mix(mix(mix(W.armRest, W.armUp, up), W.armHit, dn), W.armRest, rec);
  const elbow = mix(mix(mix(W.elbowRest, W.elbowUp, up), W.elbowHit, dn), W.elbowRest, rec);
  return { arm, elbow };
}

function swipe(A: PoseAngles, atk: F, mt: F, vr: F): void {
  const W = ZOMBIE_SWIPE;
  const u = fract(mt.div(atk).add(vr));
  const L = swipeArm(u);
  const R = swipeArm(clamp(u.sub(W.rightLag), 0, 1));
  A.armL.assign(L.arm);
  A.armR.assign(R.arm);
  A.elbowL.assign(L.elbow);
  A.elbowR.assign(R.elbow);
  const back = smoothstep(W.recStart, 1, u).oneMinus();
  const up = smoothstep(0, W.windEnd, u).mul(back);
  const dn = smoothstep(W.windEnd, W.hitEnd, u).mul(back);
  A.lean.assign(up.mul(W.leanUp).add(dn.mul(W.leanHit)).add(W.lean));
  A.twist.assign(up.mul(W.twistUp).add(dn.mul(W.twistHit)));
  A.headX.assign(dn.mul(W.headHit));
  A.legL.assign(dn.mul(-W.lunge).sub(0.2));
  A.legR.assign(0.22);
  A.kneeL.assign(dn.mul(W.kneeHit).add(W.knee));
  A.kneeR.assign(W.knee);
}

function fall(A: PoseAngles, mt: F): void {
  const f = clamp(mt.mul(2.2), 0, 1);
  A.fall.assign(f.mul(f).mul(-1.5));
  A.armL.assign(f.mul(-2.3));
  A.armR.assign(f.mul(-2.0));
  A.elbowL.assign(f.mul(-0.45));
  A.elbowR.assign(f.mul(-0.55));
  A.legL.assign(f.mul(0.25));
  A.kneeL.assign(f.mul(0.35));
  A.kneeR.assign(f.mul(0.45));
  A.headX.assign(f.mul(-0.4));
  A.sink.assign(max(mt.sub(CORPSE_SINK.after), 0).mul(CORPSE_SINK.crowd));
}

function idle(A: PoseAngles, vr: F): void {
  const I = ZOMBIE_IDLE;
  const t = GU.uTime.add(vr.mul(20));
  const sh = sin(t.mul(0.45).add(vr.mul(7)));
  A.lean.assign(sin(t.mul(1.1)).mul(I.leanSway).add(I.lean));
  A.headX.assign(sin(t.mul(0.7)).mul(I.headNod).add(I.headX));
  A.headY.assign(sin(t.mul(0.31).add(vr.mul(5))).mul(I.headLoll));
  A.armL.assign(sin(t.mul(0.9)).mul(I.armSway).add(I.arm));
  A.armR.assign(sin(t.mul(0.8).add(1)).mul(I.armSway).add(I.arm));
  A.elbowL.assign(sin(t.mul(0.9).add(0.7)).mul(I.elbowSway).add(I.elbow));
  A.elbowR.assign(sin(t.mul(0.8).add(1.9)).mul(I.elbowSway).add(I.elbow));
  A.kneeL.assign(max(sh, 0).mul(I.shiftKnee).add(I.knee));
  A.kneeR.assign(max(sh.negate(), 0).mul(I.shiftKnee).add(I.knee));
  A.hipX.assign(sh.mul(I.shiftHip));
  A.roll.assign(sin(t.mul(0.5)).mul(I.roll));
}

/** Recoil from a hit: head and torso snap back, arms fling up, knees give; `h` is the hit flash (0 when dead). */
function flinch(A: PoseAngles, h: F, vr: F): void {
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
}

/** The zombie `crowdPosition` pose by mode plus the hit flinch; `runner`: sprint gait, `atk`: attack cycle (s). */
export function zombiePose(A: PoseAngles, { ph, mode, mt, vr, b0 }: CrowdAnim, runner: boolean, atk: F): void {
  If(mode.lessThan(ANIM.move + 0.5), () => (runner ? sprint(A, ph) : shamble(A, ph, vr)))
    .ElseIf(mode.lessThan(ANIM.attack + 0.5), () => swipe(A, atk, mt, vr))
    .ElseIf(mode.lessThan(ANIM.die + 0.5), () => fall(A, mt))
    .Else(() => idle(A, vr));
  flinch(A, b0, vr);
}
