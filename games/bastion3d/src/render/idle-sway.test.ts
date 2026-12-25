// The idle of a quiet body is turned up at its trunk and nowhere else, and it still loops.
import { AnimationClip, Quaternion, QuaternionKeyframeTrack, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { livenIdle } from './idle-sway.ts';

const X = new Vector3(1, 0, 0);
const at = (deg: number): number[] => new Quaternion().setFromAxisAngle(X, (deg * Math.PI) / 180).toArray();
const widest = (t: { values: ArrayLike<number> }): number =>
  (2 * Math.acos(Math.min(1, new Quaternion().fromArray(t.values as number[], 4).w)) * 180) / Math.PI;
const clip = (deg: number): AnimationClip =>
  new AnimationClip(
    'Idle',
    2,
    ['Spine', 'Thigh_L'].map(
      (b) => new QuaternionKeyframeTrack(`${b}.quaternion`, [0, 1, 2], [...at(0), ...at(deg), ...at(0)]),
    ),
  );

test('a quiet trunk swings wider, legs do not, and the loop closes', () => {
  const c = clip(5);
  expect(livenIdle([c])).toBeCloseTo(2.2, 2);
  expect(widest(c.tracks[0])).toBeCloseTo(11, 1);
  expect(widest(c.tracks[1])).toBeCloseTo(5, 1);
  expect([...c.tracks[0].values.slice(8)]).toEqual([...c.tracks[0].values.slice(0, 4)]);
});
test('it is turned up threefold at most, and a lively one is left alone', () => {
  expect(livenIdle([clip(1)])).toBe(3);
  expect(livenIdle([clip(20)])).toBe(1);
  expect(livenIdle([])).toBe(1);
});
