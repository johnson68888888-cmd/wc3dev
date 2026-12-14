// Vitest: soldier walk, zombie and fatty shamble, runner sprint plant the stance foot and lift the swing one.
import { evalPosePoint, FIG_PIV, PART, zeroPose } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { describe, expect, it } from 'vitest';
import { type GaitTable, SOL_WALK } from '../data/pose.ts';
import { RUNNER_RUN, ZOMBIE_WALK } from '../data/zombie-pose.ts';
import { FPIV } from '../zombies/fatty-model.ts';

const leg = (p: number, G: GaitTable): number => Math.sin(p) * G.legAmp + Math.cos(p * 2) * G.legHarm2 + G.legBias;

const knee = (p: number, G: GaitTable): number =>
  Math.max(
    G.kneeMin,
    G.kneeBase + Math.cos(p + G.kneePhase1) * G.kneeAmp1 + Math.cos(p * 2 + G.kneePhase2) * G.kneeAmp2,
  );

/** Lowest foot height and highest swing-foot lift over one gait cycle. */
function footRange(G: GaitTable, piv: readonly Vec3[], footX: number): { low: number; high: number; lift: number } {
  let low = 99;
  let high = -99;
  let lift = 0;
  for (let k = 0; k < 64; k++) {
    const ph = (k / 64) * Math.PI * 2;
    const pose = zeroPose({
      legL: leg(ph, G),
      kneeL: knee(ph, G),
      legR: leg(ph + Math.PI, G),
      kneeR: knee(ph + Math.PI, G),
      hipY: G.hipBobBase + Math.cos(ph * 2) * G.hipBobAmp,
    });
    const yL = evalPosePoint(pose, piv, PART.shinL, [footX, 0, 0.04])[1];
    const yR = evalPosePoint(pose, piv, PART.shinR, [-footX, 0, 0.04])[1];
    const lo = Math.min(yL, yR);
    low = Math.min(low, lo);
    high = Math.max(high, lo);
    lift = Math.max(lift, Math.max(yL, yR));
  }
  return { low, high, lift };
}

describe('gaits', () => {
  it('soldier walk flexes the swing knee, straightens on heel strike', () => {
    expect(knee(0, SOL_WALK)).toBeGreaterThan(0.8);
    expect(knee(Math.PI / 2, SOL_WALK)).toBeLessThan(0.2);
    expect(leg(Math.PI / 2, SOL_WALK)).toBeLessThan(-0.45);
  });

  it.each([
    ['soldier walk', SOL_WALK, FIG_PIV, 0.105, 0.15],
    ['zombie shamble', ZOMBIE_WALK, FIG_PIV, 0.105, 0.12],
    ['fatty shamble', ZOMBIE_WALK, FPIV, 0.22, 0.12],
  ] as const)('%s keeps the stance foot on the ground and lifts the swing foot', (_, G, piv, x, minLift) => {
    const { low, high, lift } = footRange(G, piv, x);
    expect(low).toBeGreaterThan(-0.03);
    expect(high).toBeLessThan(0.03);
    expect(lift).toBeGreaterThan(minLift);
  });

  it('runner sprint never sinks a foot and has a flight phase', () => {
    const { low, high, lift } = footRange(RUNNER_RUN, FIG_PIV, 0.105);
    expect(low).toBeGreaterThan(-0.025);
    expect(high).toBeGreaterThan(0.03);
    expect(lift).toBeGreaterThan(0.3);
  });
});
