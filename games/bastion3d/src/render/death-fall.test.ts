// Vitest: soldier and zombie death falls end lying on the ground, backward or face down, with no part sunk in.
import { evalPosePoint, FIG_PIV, PART, type PoseValues, zeroPose } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { describe, expect, it } from 'vitest';
import { FALL_SIDE, type FallTable, SOL_FALL } from '../data/pose.ts';
import { ZOMBIE_FALL } from '../data/zombie-pose.ts';

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Numeric mirror of death-fall.ts at time mt; fwd 0 = backward, 1 = face down. */
function fallPose(mt: number, fwd: number, D: FallTable): PoseValues {
  const b = smooth(0, D.buckleT, mt);
  const t = smooth(D.tipStart, D.tipEnd, mt);
  const arm = t * (fwd ? D.armFwd : D.armBack);
  return zeroPose({
    fall: t * t * (fwd ? D.tip : -D.tip),
    kneeL: b * D.knee,
    kneeR: b * D.knee * FALL_SIDE.kneeR,
    legL: b * D.knee * FALL_SIDE.legL,
    legR: b * D.knee * FALL_SIDE.legR,
    hipY: b * D.hipY * (1 - t),
    lean: b * D.lean * (1 - t),
    armL: arm,
    armR: arm * FALL_SIDE.armR,
    elbowL: t * D.elbow,
    elbowR: t * D.elbow * FALL_SIDE.elbowR,
    headX: t * (fwd ? D.headFwd : D.headBack),
  });
}

const PTS: readonly [number, Vec3][] = [
  [PART.head, [0, 1.72, 0.05]],
  [PART.torso, [0, 1.35, 0.12]],
  [PART.torso, [0, 1.35, -0.12]],
  [PART.torso, [0, 1.0, 0.1]],
  [PART.forearmL, [0.24, 0.8, 0.035]],
  [PART.forearmR, [-0.24, 0.8, 0.035]],
  [PART.shinL, [0.105, 0.05, 0.04]],
  [PART.shinR, [-0.105, 0.05, 0.04]],
];

describe('death falls', () => {
  it.each([
    ['zombie', 'backward', ZOMBIE_FALL, 0],
    ['zombie', 'face down', ZOMBIE_FALL, 1],
    ['soldier', 'backward', SOL_FALL, 0],
  ] as const)('%s falls %s and lies on the ground without sinking into it', (_, _dir, D, fwd) => {
    for (const mt of [0.1, 0.3, 0.5, 1.2]) {
      const p = fallPose(mt, fwd, D);
      for (const [part, q] of PTS) expect(evalPosePoint(p, FIG_PIV, part, q)[1]).toBeGreaterThan(-0.08);
    }
    const head = evalPosePoint(fallPose(1.2, fwd, D), FIG_PIV, PART.head, [0, 1.72, 0.05]);
    expect(head[1]).toBeLessThan(0.45);
  });
});
