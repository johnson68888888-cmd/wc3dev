// Vitest: soldier aim / idle and hero cast poses hold the weapon two-handed; LOD triangle budgets.
import { evalPosePoint, FIG_PIV, JOINT, PART, type PoseValues, WEAPON_ANCHOR, zeroPose } from '@wc3dev/figure';
import { triCount, type Vec3 } from '@wc3dev/procgeo';
import { describe, expect, it } from 'vitest';
import { BLADE_GEAR, BLADE_RIG, bladeGeo, bladeLo } from './blade-model.ts';
import { bladeSwing } from './blade-pose.ts';
import { ZGEO, ZVAR_COMMON } from './crowd-models.ts';
import { BLADE_SLASH_POSE, BLADE_STORM_POSE, BLADE_WIND_POSE } from './data/blade-pose.ts';
import {
  FIRE_IDLE_POSE,
  FIRE_THROW_POSE,
  FIRE_THROW_TIMING,
  FIRE_WIND_POSE,
  FOOTMAN_SLASH_POSE,
  FOOTMAN_WIND_POSE,
} from './data/firebearer-pose.ts';
import { GUARD_IDLE_POSE, HERO_DAWN_POSE, HERO_FLARE_POSE } from './data/hero-pose.ts';
import { LICH_SLASH_POSE, LICH_WIND_POSE, LICH_WYRM_POSE } from './data/lich-pose.ts';
import { SOL_AIM_POSE, SOL_IDLE_POSE, type WeaponPose } from './data/pose.ts';
import { ZOMBIE_RAM_THRUST, ZOMBIE_RAM_WALK } from './data/zombie-pose.ts';
import { firebearerGeo, firebearerLo } from './firebearer-model.ts';
import { fireThrowPhase } from './firebearer-pose.ts';
import { ghoulGeo, ghoulLo } from './ghoul-model.ts';
import { GUARD_GEAR, guardGeo, guardLo } from './guard-model.ts';
import { guardsmanGeo, guardsmanLo } from './guardsman-model.ts';
import { HERO_RIG, heroGeo, heroLo } from './hero-model.ts';
import { LICH_GEAR, LICH_RIG, lichGeo, lichLo } from './lich-model.ts';
import { lichSwing } from './lich-pose.ts';
import { rangerGeo, rangerLo, sniperGeo, sniperLo } from './soldier-models.ts';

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

describe('hero cast poses', () => {
  it.each([
    ['flare', HERO_FLARE_POSE, 0.55],
    ['dawn', HERO_DAWN_POSE, 0.55],
  ] as const)('hero %s cast raises the arbalest with the left hand still on the forend', (_, table, minUp) => {
    const p = toPose(table);
    const g = JOINT.hand(-1);
    // the watchman's build (HERO_RIG): rest points map through its rig, posed about its pivots
    const at = (part: number, q: Vec3): Vec3 => evalPosePoint(p, HERO_RIG.piv, part, HERO_RIG.map(part, q));
    const grip = at(PART.weapon, g);
    const fwdPt = at(PART.weapon, [g[0], g[1] - 1, g[2]]);
    expect(fwdPt[1] - grip[1]).toBeGreaterThan(minUp);
    expect(fwdPt[2] - grip[2]).toBeGreaterThan(0.6);
    const fore = at(PART.weapon, [g[0] + 0.01, g[1] + WEAPON_ANCHOR.crossbowFore, g[2] - 0.03]);
    const handL = at(PART.forearmL, JOINT.hand(1));
    expect(dist(handL, fore)).toBeLessThan(0.02);
  });
});

describe('blademaster poses', () => {
  it('blademaster sweeps the Odachi diagonally across the front and extends horizontally in bladestorm', () => {
    const g = JOINT.hand(-1);
    const tip: readonly [number, number, number] = [g[0], g[1] - BLADE_GEAR.tipDrop, g[2] + BLADE_GEAR.tipFwd];
    const wind = evalPosePoint(toPose(BLADE_WIND_POSE), BLADE_RIG.piv, PART.weapon, BLADE_RIG.map(PART.weapon, tip));
    const slash = evalPosePoint(toPose(BLADE_SLASH_POSE), BLADE_RIG.piv, PART.weapon, BLADE_RIG.map(PART.weapon, tip));
    const storm = evalPosePoint(toPose(BLADE_STORM_POSE), BLADE_RIG.piv, PART.weapon, BLADE_RIG.map(PART.weapon, tip));
    expect(wind[1]).toBeGreaterThan(1.7);
    expect(slash[0] - wind[0]).toBeGreaterThan(0.95);
    expect(Math.hypot(storm[0], storm[2])).toBeGreaterThan(1.3);
    expect(storm[1]).toBeGreaterThan(0.65);
    expect(storm[1]).toBeLessThan(1.45);
    expect(bladeSwing(9, 9, 0.82)).toBe(0);
    expect(bladeSwing(0.05, 0.3, 0.45)).toBeGreaterThan(1);
    expect(bladeSwing(0.5, 0.05, 0.45)).toBeGreaterThan(0.5);
  });

  it('frost knight sweeps the runeblade diagonally and thrusts it skyward when summoning the Frost Wyrm', () => {
    const g = JOINT.hand(-1);
    const tip: readonly [number, number, number] = [g[0], g[1] - LICH_GEAR.tipDrop, g[2] + LICH_GEAR.tipFwd];
    const wind = evalPosePoint(toPose(LICH_WIND_POSE), LICH_RIG.piv, PART.weapon, LICH_RIG.map(PART.weapon, tip));
    const slash = evalPosePoint(toPose(LICH_SLASH_POSE), LICH_RIG.piv, PART.weapon, LICH_RIG.map(PART.weapon, tip));
    const wyrm = evalPosePoint(toPose(LICH_WYRM_POSE), LICH_RIG.piv, PART.weapon, LICH_RIG.map(PART.weapon, tip));
    expect(wind[1]).toBeGreaterThan(1.7);
    expect(slash[0] - wind[0]).toBeGreaterThan(0.85);
    expect(wyrm[1]).toBeGreaterThan(2.5);
    expect(lichSwing(9, 9, 1)).toBe(0);
    expect(lichSwing(0.05, 0.4, 1)).toBeGreaterThan(1);
    expect(lichSwing(0.6, 0.08, 1)).toBeGreaterThan(0.5);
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
    const shIdle = evalPosePoint(toPose(GUARD_IDLE_POSE), FIG_PIV, PART.forearmL, GUARD_GEAR.shield);
    const shSlash = evalPosePoint(toPose(FOOTMAN_SLASH_POSE), FIG_PIV, PART.forearmL, GUARD_GEAR.shield);
    expect(slash[0] - wind[0]).toBeGreaterThan(0.55);
    expect(shSlash[2]).toBeGreaterThan(shIdle[2] + 0.15);
  });

  it('ram aims the battering log straight ahead while marching and drives it forward on thrust', () => {
    const g = JOINT.hand(-1);
    const tip: readonly [number, number, number] = [g[0] + 0.06, g[1] - 0.95, g[2] + 0.08];
    const march = evalPosePoint(zeroPose(ZOMBIE_RAM_WALK), FIG_PIV, PART.weapon, tip);
    const T = ZOMBIE_RAM_THRUST;
    const wind = evalPosePoint(
      zeroPose({ armR: T.armRUp, elbowR: T.elbowRUp, wpnX: T.wpnXUp, wpnRecoil: T.recoilUp, lean: T.leanUp }),
      FIG_PIV,
      PART.weapon,
      tip,
    );
    const hit = evalPosePoint(
      zeroPose({ armR: T.armRHit, elbowR: T.elbowRHit, wpnX: T.wpnXHit, wpnRecoil: T.recoilHit, lean: T.leanHit }),
      FIG_PIV,
      PART.weapon,
      tip,
    );
    expect(march[2]).toBeGreaterThan(0.8);
    expect(hit[2] - wind[2]).toBeGreaterThan(0.75);
  });
});

describe('LOD budgets', () => {
  it('keeps soldier LOD 1 shadow proxies and common zombie LOD 1 / 2 / 3 cheap (ranked: crowd-variants.test)', () => {
    for (const [hi, lo] of [
      [rangerGeo, rangerLo],
      [sniperGeo, sniperLo],
      [heroGeo, heroLo],
      [guardGeo, guardLo],
      [bladeGeo, bladeLo],
      [lichGeo, lichLo],
      [ghoulGeo, ghoulLo],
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
