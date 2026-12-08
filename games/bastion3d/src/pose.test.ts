// Vitest: soldier aim / idle and hero cast poses hold the weapon two-handed; LOD triangle budgets.
import { evalPosePoint, FIG_PIV, JOINT, PART, type PoseValues, WEAPON_ANCHOR, zeroPose } from '@wc3dev/figure';
import { triCount } from '@wc3dev/procgeo';
import { describe, expect, it } from 'vitest';
import { ZGEO, ZVAR_COMMON } from './crowd-models.ts';
import { HERO_DAWN_POSE, HERO_FLARE_POSE } from './data/hero-pose.ts';
import { SOL_AIM_POSE, SOL_IDLE_POSE, type WeaponPose } from './data/pose.ts';
import { guardGeo, guardLo } from './guard-model.ts';
import { heroGeo, heroLo } from './hero-model.ts';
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
    const grip = evalPosePoint(p, FIG_PIV, PART.weapon, g);
    const fwdPt = evalPosePoint(p, FIG_PIV, PART.weapon, [g[0], g[1] - 1, g[2]]);
    expect(fwdPt[1] - grip[1]).toBeGreaterThan(minUp);
    expect(fwdPt[2] - grip[2]).toBeGreaterThan(0.6);
    const fore = evalPosePoint(p, FIG_PIV, PART.weapon, [g[0] + 0.01, g[1] + WEAPON_ANCHOR.crossbowFore, g[2] - 0.03]);
    const handL = evalPosePoint(p, FIG_PIV, PART.forearmL, JOINT.hand(1));
    expect(dist(handL, fore)).toBeLessThan(0.02);
  });
});

describe('LOD budgets', () => {
  it('keeps soldier LOD 1 shadow proxies and common zombie LOD 1 / 2 / 3 cheap (ranked: crowd-variants.test)', () => {
    for (const [hi, lo] of [
      [rangerGeo, rangerLo],
      [sniperGeo, sniperLo],
      [heroGeo, heroLo],
      [guardGeo, guardLo],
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
