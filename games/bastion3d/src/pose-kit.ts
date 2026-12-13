// Shared pose tools (TSL) for the figure gaits: pose records, the three-phase swing, the cloak and the cast switch.
import type { CrowdAnim, PoseAngles } from '@wc3dev/figure';
import { abs, clamp, exp, float, If, max, mix, sin, smoothstep, step } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { ANIM } from './anim-mode.ts';
import type { CapeLook, WeaponPose } from './data/pose.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
export type PoseKey = Exclude<keyof PoseAngles, 'cape' | 'capeWave' | 'capePh'>;
export type PoseRec = Record<PoseKey, F>;

export const POSE_KEYS: readonly PoseKey[] = [
  'legL',
  'legR',
  'legLz',
  'legRz',
  'kneeL',
  'kneeR',
  'armL',
  'armR',
  'armLy',
  'armRy',
  'armLz',
  'armRz',
  'elbowL',
  'elbowR',
  'wpnX',
  'wpnY',
  'wpnZ',
  'wpnRecoil',
  'lean',
  'twist',
  'roll',
  'headX',
  'headY',
  'hipX',
  'hipY',
  'fall',
  'sink',
];

const Z = float(0);

/** Constant PoseRec from a static WeaponPose table. */
export function poseRec(t: WeaponPose): PoseRec {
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

/** Linear blend of two PoseRec records by factor k. */
export function lerpRec(a: PoseRec, b: PoseRec, k: F): PoseRec {
  const r = {} as PoseRec;
  for (const key of POSE_KEYS) r[key] = mix(a[key], b[key], k);
  return r;
}

/** Writes every joint angle of record r to the figure's pose. */
export function putRec(A: PoseAngles, r: PoseRec): void {
  for (const key of POSE_KEYS) A[key].assign(r[key]);
}

/** Three-phase blow by phase s: ready -> wind 0..1, wind -> hit 1..2, hit -> ready 2..3 (smoothstepped). */
export function swingRec(ready: PoseRec, wind: PoseRec, hit: PoseRec, s: F): PoseRec {
  const up = lerpRec(ready, wind, smoothstep(0, 1, s));
  const down = lerpRec(up, hit, smoothstep(1, 2, s));
  return lerpRec(down, ready, smoothstep(2, 3, s));
}

/** Swing phase for aBlend.z (0..3) from the sim's blow clock: st s since the last blow landed, cd s until the next may
 *  land. Strike then recovery after a blow, the wind-up over the last windT s of the cooldown. */
export function swingPhase(st: number, cd: number, strikeT: number, windT: number, recoverT: number): number {
  if (st < strikeT) return 1 + st / strikeT;
  if (cd < windT) return 1 - cd / windT;
  if (st < strikeT + recoverT) return 2 + (st - strikeT) / recoverT;
  return 0;
}

/** Idle breathing: br (a sine) lifts both arms by `breathArm` and the hips by `breathHipY`. */
export function breathe(I: PoseRec, br: F, M: { breathArm: number; breathHipY: number }): void {
  I.armL = I.armL.add(br.mul(M.breathArm));
  I.armR = I.armR.add(br.mul(M.breathArm));
  I.hipY = I.hipY.add(br.mul(M.breathHipY));
}

type UpperKey = 'lean' | 'headX' | 'armR' | 'armRy' | 'armRz' | 'elbowR' | 'armL' | 'armLy' | 'armLz' | 'elbowL';
/** A hero's upper body while running: the table's arms, head and weapon, the arms pumping by sw (sin of the stride
 *  phase): right arm `armR` against it, right elbow `elbowR` by its size, left arm `armL` with it. */
export function runUpper(
  W: PoseRec,
  R: Record<UpperKey | 'wpnX' | 'wpnY' | 'wpnZ', number>,
  sw: F,
  armR: number,
  elbowR: number,
  armL: number,
): void {
  W.lean = float(R.lean);
  W.headX = float(R.headX);
  W.headY = Z;
  W.armR = float(R.armR).sub(sw.mul(armR));
  W.armRy = float(R.armRy);
  W.armRz = float(R.armRz);
  W.elbowR = float(R.elbowR).add(abs(sw).mul(elbowR));
  W.armL = float(R.armL).add(sw.mul(armL));
  W.armLy = float(R.armLy);
  W.armLz = float(R.armLz);
  W.elbowL = float(R.elbowL);
  W.wpnX = float(R.wpnX);
  W.wpnY = float(R.wpnY);
  W.wpnZ = float(R.wpnZ);
}

/** 1 while the figure plays its death (mode ANIM.die), else 0. */
export const dieWeight = (mode: F): F => step(ANIM.die - 0.5, mode).mul(step(mode, ANIM.die + 0.5));

/** The blow's strength 0..1: swinging (b1) and past the wind-up (b2 > 1). */
export const blowOf = ({ b1, b2 }: CrowdAnim): F => clamp(b1, 0, 1).mul(smoothstep(1, 2, b2));

/** Cloak motion for the sim modes: sways at rest, flaps with the stride, whips with `blow`, falls slack on death. */
export function simCape(A: PoseAngles, anim: CrowdAnim, L: CapeLook, blow: F = blowOf(anim)): void {
  const { ph, mode, mt, vr, b0 } = anim;
  const t = GU.uTime.add(vr.mul(L.vary));
  const walk = clamp(b0, 0, 1);
  const rest = sin(t.mul(L.rest[0])).mul(L.rest[1]).add(L.rest[2]);
  const stride = abs(sin(ph)).mul(L.walk[0]).add(L.walk[1]);
  const dead = dieWeight(mode);
  const cape = mix(rest, stride, walk).add(blow.mul(L.hit));
  A.cape.assign(mix(cape, clamp(mt.mul(L.dead[0]), 0, 1).mul(-L.dead[1]), dead));
  A.capeWave.assign(mix(float(L.wave[0]), float(L.wave[1]), walk).add(blow.mul(L.wave[2])));
  A.capePh.assign(t.mul(L.phase).add(ph.mul(walk)));
}

/** Cloak kick of a cast: lift `lift` * kick + base, wave `wave` * kick + waveBase, phase at `rate` rad / s. */
export function castCape(
  A: PoseAngles,
  kick: F,
  mt: F,
  lift: number,
  base: F | number,
  wave: number,
  waveBase: number,
  rate: number,
): void {
  A.cape.assign(kick.mul(lift).add(base));
  A.capeWave.assign(kick.mul(wave).add(waveBase));
  A.capePh.assign(mt.mul(rate));
}

/** Cast timing: charge 0..1 up to the release, recoil decaying after it, blend back to the guard over the last 40 %. */
export function phases(mt: F, d: { release: number; dur: number }): { c: F; rec: F; back: F } {
  const c = smoothstep(0, d.release, mt);
  const rec = step(d.release, mt).mul(exp(max(mt.sub(d.release), 0).mul(-6)));
  return { c, rec, back: smoothstep(d.dur * 0.6, d.dur, mt).oneMinus() };
}

type CastPose = (A: PoseAngles, mt: F) => void;
/** A hero's crowdPosition switch: the sim modes below its first cast's mode, then one pose per cast mode (the last
 *  covers every mode above). */
export function castSwitch(
  A: PoseAngles,
  anim: CrowdAnim,
  sim: (A: PoseAngles, anim: CrowdAnim) => void,
  casts: readonly (readonly [number, CastPose])[],
): void {
  const [first] = casts[0] as readonly [number, CastPose];
  let chain = If(anim.mode.lessThan(first - 0.5), () => sim(A, anim));
  for (const [mode, pose] of casts.slice(0, -1))
    chain = chain.ElseIf(anim.mode.lessThan(mode + 0.5), () => pose(A, anim.mt));
  const last = casts.at(-1) as readonly [number, CastPose];
  chain.Else(() => last[1](A, anim.mt));
}
