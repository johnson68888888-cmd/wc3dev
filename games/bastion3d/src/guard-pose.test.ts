// Vitest: the iron guard's pose tables put the hammer head and kite shield where each gait / cast reads; swing phases.
import { evalPosePoint, JOINT, PART, type PoseValues, zeroPose } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { describe, expect, it } from 'vitest';
import {
  GUARD_BULWARK_POSE,
  GUARD_HIT_POSE,
  GUARD_IDLE_POSE,
  GUARD_MOTION,
  GUARD_STOMP_POSE,
  GUARD_TOP_POSE,
  GUARD_UNBOWED_POSE,
} from './data/hero-pose.ts';
import type { WeaponPose } from './data/pose.ts';
import { GUARD_GEAR, GUARD_RIG } from './guard-model.ts';
import { guardSwing } from './guard-pose.ts';

const toPose = (w: WeaponPose): PoseValues => zeroPose({ ...w, legLz: w.legSplay, legRz: -w.legSplay });
const G = JOINT.hand(-1);
/** A standard-rig rest point of `part`, mapped to the iron guard's build and posed by `w`. */
const at = (w: WeaponPose, part: number, q: Vec3): Vec3 =>
  evalPosePoint(toPose(w), GUARD_RIG.piv, part, GUARD_RIG.map(part, q));
const head = (w: WeaponPose) => at(w, PART.weapon, [G[0], G[1] - GUARD_GEAR.headDrop, G[2]]);
const shield = (w: WeaponPose) => at(w, PART.forearmL, GUARD_GEAR.shield);
const chestZ = (w: WeaponPose) => at(w, PART.torso, [0, 1.25, 0.17])[2];
const helmY = (w: WeaponPose) => at(w, PART.head, [0, 1.68, 0])[1];

describe('iron guard pose tables', () => {
  it('idle holds the shield before the chest and the hammer low', () => {
    expect(shield(GUARD_IDLE_POSE)[2]).toBeGreaterThan(chestZ(GUARD_IDLE_POSE));
    expect(head(GUARD_IDLE_POSE)[1]).toBeLessThan(1);
  });
  it('swing raises the hammer over the helm, then lands it low in front', () => {
    expect(head(GUARD_TOP_POSE)[1]).toBeGreaterThan(helmY(GUARD_TOP_POSE));
    const hit = head(GUARD_HIT_POSE);
    expect(hit[1]).toBeLessThan(0.6);
    expect(hit[2]).toBeGreaterThan(0.6);
  });
  it('震地 drives the hammer head into the ground ahead', () => {
    const p = head(GUARD_STOMP_POSE);
    expect(p[1]).toBeLessThan(0.3);
    expect(p[2]).toBeGreaterThan(0.4);
  });
  it('盾墙 thrusts the shield forward of the chest', () => {
    expect(shield(GUARD_BULWARK_POSE)[2]).toBeGreaterThan(chestZ(GUARD_BULWARK_POSE) + 0.08);
  });
  it('不屈 lifts the hammer high overhead', () => {
    expect(head(GUARD_UNBOWED_POSE)[1]).toBeGreaterThan(2.2);
  });
});

describe('guardSwing', () => {
  const M = GUARD_MOTION;
  it('maps the blow clock to phases ready → raised → landed → ready', () => {
    expect(guardSwing(9, 9)).toBe(0);
    expect(guardSwing(9, M.windT / 2)).toBeCloseTo(0.5);
    expect(guardSwing(0, 1)).toBe(1);
    expect(guardSwing(M.strikeT / 2, 1)).toBeCloseTo(1.5);
    expect(guardSwing(M.strikeT + M.recoverT / 2, 1)).toBeCloseTo(2.5);
    expect(guardSwing(M.strikeT + M.recoverT + 0.01, 1)).toBe(0);
  });
});
