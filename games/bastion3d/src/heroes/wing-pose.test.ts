// Guard the silhouette against sliding, stretching and asymmetric feathers throughout the bow release.
import { Matrix4, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { GOLD_WING } from '../data/forge-art.ts';
import { wingPose } from './wing-pose.ts';

test('the paired shoulders stay pinned and feathers keep their length during the shot', () => {
  const anchor = new Vector3(...GOLD_WING.pivot);
  const m = new Matrix4();
  for (const [index, feather] of [...GOLD_WING.flight, ...GOLD_WING.coverts].entries()) {
    const tip = new Vector3(feather[2], feather[3], feather[4]);
    const root = new Vector3(feather[0], feather[1], anchor.z);
    for (const hit of [0, 0.5, 1]) {
      for (const side of [-1, 1]) {
        wingPose(m, side, index, index * 0.5, hit);
        const pivot = anchor.clone().applyMatrix4(m);
        expect(pivot.distanceTo(anchor.clone().setX(anchor.x * side))).toBeCloseTo(0);
        const end = tip.clone().applyMatrix4(m);
        expect(end.distanceTo(root.clone().applyMatrix4(m))).toBeCloseTo(tip.distanceTo(root));
        expect(end.x * side).toBeGreaterThan(anchor.x);
        expect(end.z).toBeLessThan(anchor.z);
      }
    }
  }
});

test('the outer feathers lift and sweep forward on release on both sides', () => {
  const feather = GOLD_WING.flight[GOLD_WING.flight.length - 1];
  const tip = new Vector3(feather[2], feather[3], feather[4]);
  const m = new Matrix4();
  for (const side of [-1, 1]) {
    wingPose(m, side, GOLD_WING.flight.length - 1, 0, 0);
    const idle = tip.clone().applyMatrix4(m);
    wingPose(m, side, GOLD_WING.flight.length - 1, 0, 1);
    const release = tip.clone().applyMatrix4(m);
    expect(release.y).toBeGreaterThan(idle.y);
    expect(release.z).toBeGreaterThan(idle.z);
  }
});
