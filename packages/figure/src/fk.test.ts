// Vitest: hierarchical skeletal FK (elbows, knees, shoulders, hips, weapon recoil) matches exact joint pivots.
import { describe, expect, it } from 'vitest';
import { armClash, evalPosePoint, FIG_PIV, JOINT, PART, zeroPose } from './index.ts';

const dist = (a: readonly [number, number, number], b: readonly [number, number, number]): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('skeletal forward kinematics', () => {
  it('rest pose is the identity transform for every part', () => {
    const rest = zeroPose();
    for (const part of Object.values(PART)) {
      const p: [number, number, number] = [0.15, 1.1, 0.05];
      expect(dist(evalPosePoint(rest, FIG_PIV, part, p), p)).toBeLessThan(1e-12);
    }
  });

  it('bends forearm about the elbow joint without shifting the elbow pivot', () => {
    const elL = JOINT.el(1);
    const handL = JOINT.hand(1);
    const bent = zeroPose({ elbowL: -Math.PI / 2 });
    const elAfter = evalPosePoint(bent, FIG_PIV, PART.forearmL, elL);
    const handAfter = evalPosePoint(bent, FIG_PIV, PART.forearmL, handL);
    expect(dist(elAfter, elL)).toBeLessThan(1e-6);
    // forearm pointing down (-y) swings forward (+z) when elbow bends -PI/2
    expect(handAfter[2]).toBeGreaterThan(elL[2] + 0.3);
    expect(Math.abs(handAfter[1] - elL[1])).toBeLessThan(0.05);
  });

  it('bends shin backward about the knee joint while thigh remains anchored', () => {
    const knL = JOINT.kn(1);
    const anL = JOINT.an(1);
    const bent = zeroPose({ kneeL: Math.PI / 2 });
    expect(dist(evalPosePoint(bent, FIG_PIV, PART.shinL, knL), knL)).toBeLessThan(1e-6);
    const anAfter = evalPosePoint(bent, FIG_PIV, PART.shinL, anL);
    // positive kneeL folds the shin backward (-z)
    expect(anAfter[2]).toBeLessThan(knL[2] - 0.35);
    expect(Math.abs(anAfter[1] - knL[1])).toBeLessThan(0.05);
  });

  it('weapon follows right elbow, shoulder, and local recoil kick', () => {
    const g = JOINT.hand(-1);
    const pAim = zeroPose({ elbowR: -Math.PI / 2 });
    const pRec = zeroPose({ elbowR: -Math.PI / 2, wpnRecoil: 0.1 });
    const a = evalPosePoint(pAim, FIG_PIV, PART.weapon, g);
    const b = evalPosePoint(pRec, FIG_PIV, PART.weapon, g);
    // +y local recoil kicks backward along -z when forearm points forward (+z)
    expect(a[2] - b[2]).toBeCloseTo(0.1, 5);
  });

  it('armClash: hanging arms are clear, an arm swung across the chest sinks in', () => {
    expect(armClash(zeroPose(), FIG_PIV, 1)).toBe(0);
    expect(armClash(zeroPose({ armRz: 0.9, armR: -0.6 }), FIG_PIV, -1)).toBeGreaterThan(0.02);
    expect(armClash(zeroPose({ armRz: -0.2, armR: -1.2 }), FIG_PIV, -1)).toBe(0);
  });
});
