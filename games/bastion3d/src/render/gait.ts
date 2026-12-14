// Shared leg gait curves (TSL): hip swing with a 2nd harmonic and a swing-phase knee flex, driven by a GaitTable.
import { cos, float, max, sin } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { GaitTable } from '../data/pose.ts';

type F = THREE.Node<'float'>;

/** Hip pitch of a leg at gait phase p (negative = thigh forward). */
export const gaitLeg = (p: F, G: GaitTable): F =>
  sin(p)
    .mul(G.legAmp)
    .add(cos(p.mul(2)).mul(G.legHarm2))
    .add(G.legBias);

/** Knee flex of a leg at gait phase p: folds through the swing, nearly straight at heel strike. */
export const gaitKnee = (p: F, G: GaitTable): F =>
  max(
    float(G.kneeMin),
    float(G.kneeBase)
      .add(cos(p.add(G.kneePhase1)).mul(G.kneeAmp1))
      .add(cos(p.mul(2).add(G.kneePhase2)).mul(G.kneeAmp2)),
  );

/** Pelvis height at gait phase p that keeps the stance foot on the ground. */
export const gaitBob = (p: F, G: GaitTable): F => cos(p.mul(2)).mul(G.hipBobAmp).add(G.hipBobBase);
