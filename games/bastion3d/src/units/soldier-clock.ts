// Soldier attack clocks for the baked clips: rifle recoil, melee and throw swing phases, shared contact timing.
import { FIRE_THROW_TIMING } from '../data/firebearer-pose.ts';
import { GUARD_MOTION } from '../data/hero-pose.ts';
import { POSE_BLEND } from '../data/pose.ts';

/** Swing phase (0..3) from the sim's blow clock: st s since the last blow landed, cd s until the next may land.
 *  Strike then recovery after a blow, the wind-up over the last windT s of the cooldown. */
function swingPhase(st: number, cd: number, strikeT: number, windT: number, recoverT: number): number {
  if (st < strikeT) return 1 + st / strikeT;
  if (cd < windT) return 1 - cd / windT;
  if (st < strikeT + recoverT) return 2 + (st - strikeT) / recoverT;
  return 0;
}

/** Firebearer overhand throw phase (0..3): wind-up 0->1, whip throw 1->2, recovery 2->3. */
export function fireThrowPhase(st: number, cd: number): number {
  const M = FIRE_THROW_TIMING;
  return swingPhase(st, cd, M.throwT, M.windT, M.recoverT);
}

/** Guardsman broadsword swing phase (0..3). */
export function guardSwing(st: number, cd: number): number {
  const M = GUARD_MOTION;
  return swingPhase(st, cd, M.strikeT, M.windT, M.recoverT);
}

/** Positive impulse, then a negative recovery weight before settling back on target. */
export function shotEnvelope(st: number, rifle: boolean): number {
  const p = POSE_BLEND;
  const end = rifle ? p.settleRifle : p.settleCrossbow;
  if (st >= end) return 0;
  const rise = Math.min(1, st / p.recoilRise);
  const kick = rise * Math.exp(-Math.max(0, st - p.recoilRise) * (rifle ? p.recoilRifle : p.recoilCrossbow));
  const u = Math.max(0, (st - p.settleStart) / (end - p.settleStart));
  const ease = Math.sin(Math.PI * u);
  return kick * (1 - u) - ease * ease * (rifle ? 0.5 : 0.32);
}

/** Map both field and garrison cooldowns to contact at 55% of the baked attack. */
export function strikePhase(age: number, remaining: number, lag = 0): number {
  const period = Math.max(0.001, age + Math.max(0, remaining));
  return (Math.min(0.999, Math.max(0, age - lag) / period) + 0.55) % 1;
}
