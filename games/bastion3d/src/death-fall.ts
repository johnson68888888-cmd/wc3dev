// Shared death fall (TSL) for soldiers and zombies: the knees buckle, then the body tips backward or face down.
import { max, mix, smoothstep } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type { FallTable } from './data/pose.ts';
import { CORPSE_SINK } from './data/view.ts';

type F = THREE.Node<'float'>;
export type FallKey =
  | 'fall'
  | 'kneeL'
  | 'kneeR'
  | 'legL'
  | 'legR'
  | 'hipY'
  | 'lean'
  | 'armL'
  | 'armR'
  | 'elbowL'
  | 'elbowR'
  | 'headX'
  | 'sink';

/** Pose angles of the fall at time mt (s since death); `fwd` 0 = backward, 1 = face down. The corpse then sinks. */
export function deathFall(mt: F, fwd: F | number, D: FallTable): Record<FallKey, F> {
  const b = smoothstep(0, D.buckleT, mt);
  const t = smoothstep(D.tipStart, D.tipEnd, mt);
  const arm = t.mul(mix(D.armBack, D.armFwd, fwd));
  return {
    fall: t.mul(t).mul(mix(-D.tip, D.tip, fwd)),
    kneeL: b.mul(D.knee),
    kneeR: b.mul(D.knee * 0.8),
    legL: b.mul(D.knee * -0.4),
    legR: b.mul(D.knee * -0.3),
    hipY: b.mul(D.hipY).mul(t.oneMinus()),
    lean: b.mul(D.lean).mul(t.oneMinus()),
    armL: arm,
    armR: arm.mul(0.85),
    elbowL: t.mul(D.elbow),
    elbowR: t.mul(D.elbow * 1.2),
    headX: t.mul(mix(D.headBack, D.headFwd, fwd)),
    sink: max(mt.sub(CORPSE_SINK.after), 0).mul(CORPSE_SINK.crowd),
  };
}
