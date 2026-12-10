// Hero gaits (TSL) for figure crowdPosition: the soldier rig's two-handed idle / carry / aim, plus the cast poses.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { abs, clamp, exp, float, If, max, mix, sin, smoothstep, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { ANIM, HERO_ANIM } from './anim-mode.ts';
import { HERO_CAST, HERO_DAWN_POSE, HERO_FLARE_POSE } from './data/hero-pose.ts';
import { SOL_AIM_POSE, SOL_IDLE_POSE, SOL_RECOIL, type WeaponPose } from './data/pose.ts';
import { HERO_VIEW } from './data/view-units.ts';
import { soldierPose } from './soldier-pose.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
type TableKey = Exclude<keyof WeaponPose, 'legSplay'>;
type Extra = Partial<Record<TableKey, F>>;

const GUARD = SOL_IDLE_POSE.crossbow;
const AIM = SOL_AIM_POSE.crossbow;
const KEYS = Object.keys(GUARD).filter((k) => k !== 'legSplay') as TableKey[];

/** Assigns the blend of two two-handed tables (k = 0 → a, 1 → b) plus additive extras; both hands stay on the stock. */
function table(A: PoseAngles, a: WeaponPose, b: WeaponPose, k: F, extra: Extra = {}): void {
  for (const key of KEYS) {
    const v = mix(float(a[key]), float(b[key]), k);
    A[key].assign(extra[key] ? v.add(extra[key]) : v);
  }
  const sp = mix(float(a.legSplay), float(b.legSplay), k);
  A.legLz.assign(sp);
  A.legRz.assign(sp.negate());
  A.hipX.assign(0);
  A.fall.assign(0);
  A.sink.assign(0);
}

/** Cloak motion for the sim modes: a slow sway at rest, flapping on the march, a flick at each shot, slack on death. */
function simCape(A: PoseAngles, { ph, mode, mt, vr, b0, b2 }: CrowdAnim): void {
  const t = GU.uTime.add(vr.mul(20));
  const walk = clamp(b0, 0, 1);
  const rest = sin(t.mul(0.8)).mul(0.03).add(0.05);
  const march = abs(sin(ph)).mul(0.08).add(0.3);
  const dead = step(ANIM.die - 0.5, mode).mul(step(mode, ANIM.die + 0.5));
  const cape = mix(rest, march, walk).add(b2.mul(0.18));
  A.cape.assign(mix(cape, clamp(mt.mul(2.2), 0, 1).mul(-0.6), dead));
  A.capeWave.assign(mix(float(0.04), float(0.12), walk).add(b2.mul(0.12)));
  A.capePh.assign(t.mul(1.8).add(ph.mul(walk)));
}

/** Cast timing: charge 0..1 up to the release, recoil decaying after it, blend back to the guard over the last 40 %. */
export function phases(mt: F, d: { release: number; dur: number }): { c: F; rec: F; back: F } {
  const c = smoothstep(0, d.release, mt);
  const rec = step(d.release, mt).mul(exp(max(mt.sub(d.release), 0).mul(-6)));
  return { c, rec, back: smoothstep(d.dur * 0.6, d.dur, mt).oneMinus() };
}

/** Release kick shared by the shots: bolt slide, muzzle lift, arms and torso absorbing it. */
function kick(A: PoseAngles, rec: F): Extra {
  const r = rec.mul(HERO_CAST.kickMul);
  A.wpnRecoil.assign(r.mul(SOL_RECOIL.kickCrossbow));
  return {
    wpnX: r.mul(SOL_RECOIL.wpnLift),
    armL: r.mul(SOL_RECOIL.armLift),
    armR: r.mul(SOL_RECOIL.armLift),
    elbowR: r.mul(SOL_RECOIL.elbowFlex),
    elbowL: r.mul(SOL_RECOIL.elbowFlex * 0.7),
    lean: r.mul(SOL_RECOIL.leanBack),
  };
}

function cloak(A: PoseAngles, mt: F, rec: F, base: F | number, rate: number): void {
  A.cape.assign(rec.mul(0.55).add(base));
  A.capeWave.assign(rec.mul(0.25).add(0.04));
  A.capePh.assign(mt.mul(rate));
}

/** 穿刺箭: shoulders the arbalest into a braced lunge, sights down the rail, a hard kick at the release. */
function pierce(A: PoseAngles, mt: F): void {
  const { c, rec, back } = phases(mt, HERO_VIEW.cast.pierce);
  const L = c.mul(back);
  const ex = kick(A, rec.mul(back));
  table(A, GUARD, AIM, L, {
    ...ex,
    legL: L.mul(-HERO_CAST.lungeLeg),
    legR: L.mul(HERO_CAST.lungeLeg),
    kneeL: L.mul(HERO_CAST.lungeKnee),
    kneeR: L.mul(HERO_CAST.lungeKnee * 0.6),
    hipY: L.mul(HERO_CAST.lungeHipY),
    headX: L.mul(HERO_CAST.sightHead),
  });
  cloak(A, mt, rec, 0.1, 16);
}

/** 火雨: raises the arbalest high over the horde, leaning back, and looses into the sky. */
function flare(A: PoseAngles, mt: F): void {
  const { c, rec, back } = phases(mt, HERO_VIEW.cast.flare);
  table(A, GUARD, HERO_FLARE_POSE, c.mul(back), kick(A, rec.mul(back)));
  cloak(A, mt, rec, c.mul(0.12), 14);
}

/** 破晓: crouches over the arbalest, then thrusts it overhead in both hands; the cloak billows with the burst. */
function dawn(A: PoseAngles, mt: F): void {
  const D = HERO_VIEW.cast.dawn;
  const { c, rec, back } = phases(mt, D);
  const up = smoothstep(D.release, D.release + HERO_CAST.thrust, mt).mul(back);
  const crouch = c.mul(smoothstep(D.release, D.release + HERO_CAST.thrust, mt).oneMinus());
  table(A, GUARD, HERO_DAWN_POSE, up, {
    legL: crouch.mul(HERO_CAST.crouchLeg),
    legR: crouch.mul(HERO_CAST.crouchLeg),
    kneeL: crouch.mul(HERO_CAST.crouchKnee),
    kneeR: crouch.mul(HERO_CAST.crouchKnee),
    lean: crouch.mul(HERO_CAST.crouchLean),
    headX: crouch.mul(HERO_CAST.crouchHead),
    hipY: crouch.mul(HERO_CAST.crouchHipY),
  });
  A.wpnRecoil.assign(0);
  A.cape.assign(rec.mul(0.9).add(up.mul(0.2)));
  A.capeWave.assign(rec.mul(0.35).add(0.05));
  A.capePh.assign(mt.mul(10));
}

/** The hero's `crowdPosition` pose: the sim modes share the soldier rig (hero style), then the view-only casts. */
export function heroPose(A: PoseAngles, anim: CrowdAnim): void {
  If(anim.mode.lessThan(HERO_ANIM.pierce - 0.5), () => {
    soldierPose(A, anim);
    simCape(A, anim);
  })
    .ElseIf(anim.mode.lessThan(HERO_ANIM.pierce + 0.5), () => pierce(A, anim.mt))
    .ElseIf(anim.mode.lessThan(HERO_ANIM.flare + 0.5), () => flare(A, anim.mt))
    .Else(() => dawn(A, anim.mt));
}
