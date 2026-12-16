// Vitest: soldier aim / idle and crowd poses hold weapons cleanly; LOD triangle budgets.
import { evalPosePoint, FIG_PIV, JOINT, PART, type PoseValues, WEAPON_ANCHOR, zeroPose } from '@wc3dev/figure';
import { triCount } from '@wc3dev/procgeo';
import { describe, expect, it } from 'vitest';
import {
  FIRE_IDLE_POSE,
  FIRE_THROW_POSE,
  FIRE_THROW_TIMING,
  FIRE_WIND_POSE,
  FOOTMAN_SLASH_POSE,
  FOOTMAN_WIND_POSE,
} from '../data/firebearer-pose.ts';
import { GUARD_IDLE_POSE, GUARD_MOTION } from '../data/hero-pose.ts';
import { RAM_ACT } from '../data/motion/ram.ts';
import { POSE_BLEND, SOL_AIM_POSE, SOL_IDLE_POSE, type WeaponPose } from '../data/pose.ts';
import { ZOMBIE_RAM_WALK } from '../data/zombie-pose.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { firebearerGeo, firebearerLo } from '../units/firebearer-model.ts';
import { fireThrowPhase } from '../units/firebearer-pose.ts';
import { guardSwing } from '../units/guard-pose.ts';
import { GUARDSMAN_SHIELD, guardsmanGeo, guardsmanLo } from '../units/guardsman-model.ts';
import { rangerGeo, rangerLo, sniperGeo, sniperLo } from '../units/soldier-models.ts';
import { shotEnvelope } from '../units/soldier-pose.ts';
import { ZGEO, ZVAR_COMMON } from '../zombies/crowd-models.ts';

const toPose = (w: WeaponPose): PoseValues => zeroPose({ ...w, legLz: w.legSplay, legRz: -w.legSplay });

const dist = (a: readonly [number, number, number], b: readonly [number, number, number]): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('soldier skeletal poses', () => {
  it.each([
    ['crossbow', SOL_AIM_POSE.crossbow, WEAPON_ANCHOR.crossbowFore],
    ['rifle', SOL_AIM_POSE.rifle, WEAPON_ANCHOR.rifleFore],
  ] as const)('%s aim points dead ahead (+z) with left hand supporting the forend', (_, table, foreOff) => {
    const p = toPose(table);
    const g = JOINT.hand(-1);
    const grip = evalPosePoint(p, FIG_PIV, PART.weapon, g);
    const fwdPt = evalPosePoint(p, FIG_PIV, PART.weapon, [g[0], g[1] - 1, g[2]]);
    const upPt = evalPosePoint(p, FIG_PIV, PART.weapon, [g[0], g[1], g[2] + 1]);
    expect(fwdPt[2] - grip[2]).toBeGreaterThan(0.995);
    expect(upPt[1] - grip[1]).toBeGreaterThan(0.995);
    const fore = evalPosePoint(p, FIG_PIV, PART.weapon, [g[0] + 0.01, g[1] + foreOff, g[2] - 0.03]);
    const handL = evalPosePoint(p, FIG_PIV, PART.forearmL, JOINT.hand(1));
    expect(dist(handL, fore)).toBeLessThan(0.02);
  });

  it.each([
    ['crossbow', SOL_IDLE_POSE.crossbow, WEAPON_ANCHOR.crossbowFore],
    ['rifle', SOL_IDLE_POSE.rifle, WEAPON_ANCHOR.rifleFore],
  ] as const)('%s idle holds weapon across front with left hand on the forend', (_, table, foreOff) => {
    const p = toPose(table);
    const g = JOINT.hand(-1);
    const fore = evalPosePoint(p, FIG_PIV, PART.weapon, [g[0] + 0.01, g[1] + foreOff, g[2] - 0.025]);
    const handL = evalPosePoint(p, FIG_PIV, PART.forearmL, JOINT.hand(1));
    expect(dist(handL, fore)).toBeLessThan(0.02);
  });
});

describe('role-distinct attack poses', () => {
  it('firebearer cocks the burning pot overhead on wind-up and whips it forward on throw', () => {
    const g = JOINT.hand(-1);
    const potPt: readonly [number, number, number] = [g[0], g[1] - 0.25, g[2]];
    const idle = evalPosePoint(toPose(FIRE_IDLE_POSE), FIG_PIV, PART.weapon, potPt);
    const wind = evalPosePoint(toPose(FIRE_WIND_POSE), FIG_PIV, PART.weapon, potPt);
    const rel = evalPosePoint(toPose(FIRE_THROW_POSE), FIG_PIV, PART.weapon, potPt);
    expect(wind[1]).toBeGreaterThan(idle[1] + 0.35);
    expect(rel[2]).toBeGreaterThan(wind[2] + 0.55);
    const T = FIRE_THROW_TIMING;
    expect(fireThrowPhase(9, 9)).toBe(0);
    expect(fireThrowPhase(9, T.windT / 2)).toBeCloseTo(0.5);
    expect(fireThrowPhase(T.throwT / 2, 1)).toBeCloseTo(1.5);
  });

  it('guardsman sweeps the broadsword across the front and thrusts the shield forward', () => {
    const g = JOINT.hand(-1);
    const tip: readonly [number, number, number] = [g[0], g[1] - 0.65, g[2]];
    const wind = evalPosePoint(toPose(FOOTMAN_WIND_POSE), FIG_PIV, PART.weapon, tip);
    const slash = evalPosePoint(toPose(FOOTMAN_SLASH_POSE), FIG_PIV, PART.weapon, tip);
    const shIdle = evalPosePoint(toPose(GUARD_IDLE_POSE), FIG_PIV, PART.forearmL, GUARDSMAN_SHIELD);
    const shSlash = evalPosePoint(toPose(FOOTMAN_SLASH_POSE), FIG_PIV, PART.forearmL, GUARDSMAN_SHIELD);
    expect(slash[0] - wind[0]).toBeGreaterThan(0.55);
    expect(shSlash[2]).toBeGreaterThan(shIdle[2] + 0.15);
    const M = GUARD_MOTION;
    expect(guardSwing(9, 9)).toBe(0);
    expect(guardSwing(9, M.windT / 2)).toBeCloseTo(0.5);
    expect(guardSwing(0, 1)).toBe(1);
    expect(guardSwing(M.strikeT / 2, 1)).toBeCloseTo(1.5);
    expect(guardSwing(M.strikeT + M.recoverT / 2, 1)).toBeCloseTo(2.5);
    expect(guardSwing(M.strikeT + M.recoverT + 0.01, 1)).toBe(0);
  });

  it('ram aims the battering log straight ahead while marching and drives it forward on thrust', () => {
    const g = JOINT.hand(-1);
    const tip: readonly [number, number, number] = [g[0] + 0.06, g[1] - 0.95, g[2] + 0.08];
    const march = evalPosePoint(zeroPose(ZOMBIE_RAM_WALK), FIG_PIV, PART.weapon, tip);
    const at = (i: number) =>
      evalPosePoint(zeroPose({ ...RAM_ACT.rest, ...RAM_ACT.attack[i][1] }), FIG_PIV, PART.weapon, tip);
    const impact = RAM_ACT.attack.findIndex(([t]) => t === ZOMBIE.hitAt);
    const wind = at(impact - 1);
    const hit = at(impact);
    expect(march[2]).toBeGreaterThan(0.8);
    expect(hit[2] - wind[2]).toBeGreaterThan(0.75);
  });
});

describe('LOD budgets', () => {
  it('keeps soldier LOD 1 shadow proxies and common zombie LOD 1 / 2 / 3 cheap (ranked: crowd-variants.test)', () => {
    for (const [hi, lo] of [
      [rangerGeo, rangerLo],
      [sniperGeo, sniperLo],
      [guardsmanGeo, guardsmanLo],
      [firebearerGeo, firebearerLo],
    ]) {
      expect(triCount(lo)).toBeLessThan(triCount(hi) * 0.35);
      expect(triCount(lo)).toBeLessThan(1800);
    }
    for (const [type, vs] of ZGEO.entries()) {
      for (const v of vs.slice(0, ZVAR_COMMON[type])) {
        expect(triCount(v.lo)).toBeLessThan(1600);
        expect(triCount(v.lo2)).toBeLessThan(850);
        expect(triCount(v.lo3)).toBeLessThan(260);
      }
    }
  });
});
it('the ranger settles before the sniper, both return to aim before the next cycle', () => {
  const p = POSE_BLEND;
  for (const rifle of [true, false]) {
    const end = rifle ? p.settleRifle : p.settleCrossbow;
    expect(shotEnvelope(0, rifle)).toBe(0);
    expect(shotEnvelope(p.recoilRise, rifle)).toBeCloseTo(1);
    expect(shotEnvelope((p.settleStart + end) / 2, rifle)).toBeLessThan(0);
    expect(shotEnvelope(end, rifle)).toBe(0);
  }
  expect(shotEnvelope(p.settleCrossbow, true)).toBeLessThan(0);
});
