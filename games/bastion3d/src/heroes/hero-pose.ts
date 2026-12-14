// Hero gaits (TSL) for figure crowdPosition: the soldier rig's two-handed idle / carry / aim, plus the cast poses.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { float, mix, smoothstep } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { HERO_CAPE, HERO_CAST, HERO_DAWN_POSE, HERO_FLARE_POSE } from '../data/hero-pose.ts';
import { SOL_AIM_POSE, SOL_IDLE_POSE, SOL_RECOIL, type WeaponPose } from '../data/pose.ts';
import { HERO_VIEW } from '../data/view-units.ts';
import { castCape, castSwitch, phases, simCape } from '../render/pose-kit.ts';
import { HERO_ANIM } from '../sim/anim-mode.ts';
import { soldierPose } from '../units/soldier-pose.ts';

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
  castCape(A, rec, mt, 0.55, 0.1, 0.25, 0.04, 16);
}

/** 火雨: raises the arbalest high over the horde, leaning back, and looses into the sky. */
function flare(A: PoseAngles, mt: F): void {
  const { c, rec, back } = phases(mt, HERO_VIEW.cast.flare);
  table(A, GUARD, HERO_FLARE_POSE, c.mul(back), kick(A, rec.mul(back)));
  castCape(A, rec, mt, 0.55, c.mul(0.12), 0.25, 0.04, 14);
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
  castCape(A, rec, mt, 0.9, up.mul(0.2), 0.35, 0.05, 10);
}

/** The hero's `crowdPosition` pose: the sim modes share the soldier rig (hero style), then the view-only casts. */
export function heroPose(A: PoseAngles, anim: CrowdAnim): void {
  castSwitch(A, anim, sim, [
    [HERO_ANIM.pierce, pierce],
    [HERO_ANIM.flare, flare],
    [HERO_ANIM.dawn, dawn],
  ]);
}

function sim(A: PoseAngles, anim: CrowdAnim): void {
  soldierPose(A, anim);
  simCape(A, anim, HERO_CAPE, anim.b2);
}
