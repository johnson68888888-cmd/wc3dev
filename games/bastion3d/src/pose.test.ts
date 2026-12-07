// Vitest: soldier aim / idle and hero cast poses hold the weapon two-handed; walk clears the swing foot.
import { evalPosePoint, FIG_PIV, JOINT, PART, type PoseValues, WEAPON_ANCHOR, zeroPose } from '@wc3dev/figure';
import { triCount } from '@wc3dev/procgeo';
import { describe, expect, it } from 'vitest';
import { ZGEO, ZVAR_COMMON } from './crowd-models.ts';
import { HERO_DAWN_POSE, HERO_FLARE_POSE } from './data/hero-pose.ts';
import { SOL_AIM_POSE, SOL_IDLE_POSE, SOL_WALK, type WeaponPose } from './data/pose.ts';
import { heroGeo, heroLo } from './hero-model.ts';
import { rangerGeo, rangerLo, sniperGeo, sniperLo } from './soldier-models.ts';

const toPose = (w: WeaponPose): PoseValues => zeroPose({ ...w, legLz: w.legSplay, legRz: -w.legSplay });

const dist = (a: readonly [number, number, number], b: readonly [number, number, number]): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const walkLeg = (ph: number): number =>
  Math.sin(ph) * SOL_WALK.legAmp + Math.cos(ph * 2) * SOL_WALK.legHarm2 + SOL_WALK.legBias;

const walkKnee = (ph: number): number =>
  Math.max(
    SOL_WALK.kneeMin,
    SOL_WALK.kneeBase +
      Math.cos(ph + SOL_WALK.kneePhase1) * SOL_WALK.kneeAmp1 +
      Math.cos(ph * 2 + SOL_WALK.kneePhase2) * SOL_WALK.kneeAmp2,
  );

function walkFootRange(): { low: number; high: number } {
  let low = 99;
  let high = 0;
  for (let k = 0; k < 32; k++) {
    const ph = (k / 32) * Math.PI * 2;
    const pose = zeroPose({
      legL: walkLeg(ph),
      kneeL: walkKnee(ph),
      legR: walkLeg(ph + Math.PI),
      kneeR: walkKnee(ph + Math.PI),
      hipY: SOL_WALK.hipBobBase + Math.cos(ph * 2) * SOL_WALK.hipBobAmp,
    });
    const yL = evalPosePoint(pose, FIG_PIV, PART.shinL, [0.105, 0, 0.04])[1];
    const yR = evalPosePoint(pose, FIG_PIV, PART.shinR, [-0.105, 0, 0.04])[1];
    low = Math.min(low, yL, yR);
    high = Math.max(high, yL, yR);
  }
  return { low, high };
}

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

describe('gait and LOD', () => {
  it('walk cycle flexes the swing knee, straightens on heel strike and keeps planted feet near ground', () => {
    expect(walkKnee(0)).toBeGreaterThan(0.8);
    expect(walkKnee(Math.PI / 2)).toBeLessThan(0.2);
    expect(walkLeg(Math.PI / 2)).toBeLessThan(-0.45);
    const { low, high } = walkFootRange();
    expect(low).toBeGreaterThan(-0.02);
    expect(low).toBeLessThan(0.02);
    expect(high).toBeGreaterThan(0.15);
  });

  it('keeps soldier LOD 1 shadow proxies and common zombie LOD 1 / 2 cheap (ranked: crowd-variants.test)', () => {
    for (const [hi, lo] of [
      [rangerGeo, rangerLo],
      [sniperGeo, sniperLo],
      [heroGeo, heroLo],
    ]) {
      expect(triCount(lo)).toBeLessThan(triCount(hi) * 0.35);
      expect(triCount(lo)).toBeLessThan(1800);
    }
    for (const [type, vs] of ZGEO.entries()) {
      for (const v of vs.slice(0, ZVAR_COMMON[type])) {
        expect(triCount(v.lo)).toBeLessThan(1600);
        expect(triCount(v.lo2)).toBeLessThan(850);
      }
    }
  });
});
