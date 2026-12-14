// Distinct zombie attack animations (TSL) dispatched by ZSTYLE in CrowdMember.b1: walker swipe, runner cross-slash
// flurry, heavy two-handed smash, bloater toxic belly-heave, and ram battering-log thrust.
import type { PoseAngles } from '@wc3dev/figure';
import { clamp, float, fract, If, mix, sin, smoothstep } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import {
  ZOMBIE_BLOAT_HEAVE,
  ZOMBIE_HEAVY_SLAM,
  ZOMBIE_RAM_THRUST,
  ZOMBIE_RUNNER_ATK,
  ZOMBIE_SWIPE,
  ZSTYLE,
} from '../data/zombie-pose.ts';

type F = THREE.Node<'float'>;

/** One arm of the walker claw swipe at cycle point u. */
function swipeArm(u: F): { arm: F; elbow: F } {
  const W = ZOMBIE_SWIPE;
  const up = smoothstep(0, W.windEnd, u);
  const dn = smoothstep(W.windEnd, W.hitEnd, u);
  const rec = smoothstep(W.recStart, 1, u);
  const arm = mix(mix(mix(W.armRest, W.armUp, up), W.armHit, dn), W.armRest, rec);
  const elbow = mix(mix(mix(W.elbowRest, W.elbowUp, up), W.elbowHit, dn), W.elbowRest, rec);
  return { arm, elbow };
}

/** Walker claw swipe: asymmetric bilateral overhead grab and lunge. */
function walkerSwipe(A: PoseAngles, u: F): void {
  const W = ZOMBIE_SWIPE;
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

/** Runner / elite feral cross-slash flurry: rapid alternating left-right slashing arcs with wide twists. */
function runnerFlurry(A: PoseAngles, u: F): void {
  const R = ZOMBIE_RUNNER_ATK;
  const p = u.mul(Math.PI * 4);
  const s = sin(p);
  const hit = sin(u.mul(Math.PI * 2))
    .mul(0.5)
    .add(0.5);
  A.armL.assign(s.mul(R.armAmp).add(R.armBase));
  A.armR.assign(s.mul(-R.armAmp).add(R.armBase));
  A.armLz.assign(R.armSplay);
  A.armRz.assign(-R.armSplay);
  A.elbowL.assign(s.mul(-R.elbowAmp).add(R.elbowBase));
  A.elbowR.assign(s.mul(R.elbowAmp).add(R.elbowBase));
  A.lean.assign(float(R.lean).add(hit.mul(0.18)));
  A.twist.assign(s.mul(R.twistAmp));
  A.roll.assign(s.mul(R.rollAmp));
  A.headX.assign(R.headX);
  A.legL.assign(hit.mul(-R.lunge).sub(0.22));
  A.legR.assign(0.28);
  A.kneeL.assign(R.knee);
  A.kneeR.assign(R.knee);
}

/** Heavy brute / butcher / champion synchronized two-handed overhead slam. */
function heavySlam(A: PoseAngles, u: F): void {
  const H = ZOMBIE_HEAVY_SLAM;
  const up = smoothstep(0, H.windEnd, u);
  const dn = smoothstep(H.windEnd, H.hitEnd, u);
  const rec = smoothstep(H.recStart, 1, u);
  const arm = mix(mix(mix(H.armRest, H.armUp, up), H.armHit, dn), H.armRest, rec);
  const elb = mix(mix(mix(H.elbowRest, H.elbowUp, up), H.elbowHit, dn), H.elbowRest, rec);
  const back = rec.oneMinus();
  const lean = mix(float(0.14), mix(float(H.leanUp), float(H.leanHit), dn), up.mul(back));
  A.armL.assign(arm);
  A.armR.assign(arm);
  A.armLz.assign(H.armSplay);
  A.armRz.assign(-H.armSplay);
  A.elbowL.assign(elb);
  A.elbowR.assign(elb);
  A.lean.assign(lean);
  A.headX.assign(mix(float(H.headUp), float(H.headHit), dn).mul(up.mul(back)));
  A.legL.assign(dn.mul(-H.lunge).mul(back).sub(0.2));
  A.legR.assign(0.25);
  A.kneeL.assign(dn.mul(H.kneeHit).mul(back).add(H.knee));
  A.kneeR.assign(H.knee);
}

/** Bloater swollen belly-heave lunge: rears back spreading arms wide, then slams its glowing gut forward. */
function bloatHeave(A: PoseAngles, u: F): void {
  const B = ZOMBIE_BLOAT_HEAVE;
  const up = smoothstep(0, B.windEnd, u);
  const dn = smoothstep(B.windEnd, B.hitEnd, u);
  const back = smoothstep(B.recStart, 1, u).oneMinus();
  const active = up.mul(back);
  const arm = mix(float(B.armUp), float(B.armHit), dn);
  const splay = mix(float(B.armSplayUp), float(B.armSplayHit), dn);
  A.armL.assign(mix(float(-0.45), arm, active));
  A.armR.assign(mix(float(-0.45), arm, active));
  A.armLz.assign(mix(float(0.45), splay, active));
  A.armRz.assign(mix(float(-0.45), splay.negate(), active));
  A.elbowL.assign(B.elbow);
  A.elbowR.assign(B.elbow);
  A.lean.assign(mix(float(-0.12), mix(float(B.leanUp), float(B.leanHit), dn), active));
  A.headX.assign(mix(float(B.headUp), float(B.headHit), dn).mul(active));
  A.legL.assign(dn.mul(-B.lunge).mul(back).sub(0.18));
  A.legR.assign(0.22);
  A.kneeL.assign(B.knee);
  A.kneeR.assign(B.knee);
}

/** Ram siege battering-log thrust: draws shoulder and spiked log back, then explodes straight ahead into walls. */
function ramThrust(A: PoseAngles, u: F): void {
  const T = ZOMBIE_RAM_THRUST;
  const up = smoothstep(0, T.windEnd, u);
  const dn = smoothstep(T.windEnd, T.hitEnd, u);
  const back = smoothstep(T.recStart, 1, u).oneMinus();
  const act = up.mul(back);
  A.armR.assign(mix(float(-0.48), mix(float(T.armRUp), float(T.armRHit), dn), act));
  A.elbowR.assign(mix(float(-0.92), mix(float(T.elbowRUp), float(T.elbowRHit), dn), act));
  A.wpnX.assign(mix(float(-0.17), mix(float(T.wpnXUp), float(T.wpnXHit), dn), act));
  A.wpnRecoil.assign(mix(float(T.recoilUp), float(T.recoilHit), dn).mul(act));
  A.armL.assign(mix(float(-1.05), mix(float(T.armLUp), float(T.armLHit), dn), act));
  A.armLy.assign(T.armLy);
  A.elbowL.assign(T.elbowL);
  A.twist.assign(mix(float(-0.2), mix(float(T.twistUp), float(T.twistHit), dn), act));
  A.lean.assign(mix(float(0.25), mix(float(T.leanUp), float(T.leanHit), dn), act));
  A.legL.assign(dn.mul(-T.lunge).mul(back).sub(0.22));
  A.legR.assign(0.28);
  A.kneeL.assign(T.knee);
  A.kneeR.assign(T.knee);
}

/** Dispatches the attack animation for zombie style `style` (`ZSTYLE`) over its cycle `atk`. */
export function zombieAttack(A: PoseAngles, style: F, atk: F, mt: F, vr: F): void {
  const u = fract(mt.div(atk).add(vr));
  If(style.lessThan(ZSTYLE.walker + 0.5), () => walkerSwipe(A, u))
    .ElseIf(style.lessThan(ZSTYLE.runner + 0.5), () => runnerFlurry(A, u))
    .ElseIf(style.lessThan(ZSTYLE.heavy + 0.5), () => heavySlam(A, u))
    .ElseIf(style.lessThan(ZSTYLE.bloat + 0.5), () => bloatHeave(A, u))
    .Else(() => ramThrust(A, u));
}
