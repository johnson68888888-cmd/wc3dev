// The head uses an additive layer so a breath cannot reset the flight or the tail.
import * as T from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { strikePhase } from '../units/soldier-clock.ts';
import { isolateBreath } from './wyrm-glb.ts';

vi.mock('../render/gltf.ts', () => ({ modelFiles: {} }));

test('a breath layers only head motion, relative to the first pose', () => {
  const pose = (a: number) => new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), a).toArray();
  const clip = new T.AnimationClip(
    'Breath',
    1,
    ['Head', 'Neck', 'Throat', 'Jaw', 'WingL', 'WristR', 'Tail7', 'Spine'].map(
      (key) =>
        new T.QuaternionKeyframeTrack(`${key}.quaternion`, [0, 0.5, 1], [...pose(0.22), ...pose(0.48), ...pose(0.22)]),
    ),
  );
  isolateBreath(clip);
  expect(clip.blendMode).toBe(T.AdditiveAnimationBlendMode);
  expect(clip.tracks.map((t) => t.name)).toEqual([
    'Head.quaternion',
    'Neck.quaternion',
    'Throat.quaternion',
    'Jaw.quaternion',
  ]);
  const q = new T.Quaternion();
  for (const track of clip.tracks) {
    expect(q.fromArray(track.values, 0).x).toBeCloseTo(0, 5);
    expect(q.fromArray(track.values, 4).x).toBeCloseTo(Math.sin(0.13), 5);
    expect(q.fromArray(track.values, 8).x).toBeCloseTo(0, 5);
  }
});
test('field and garrison strikes stay on the same frame at any cooldown', () => {
  for (const seconds of [0.37, 0.78, 1, 2.2]) {
    expect(strikePhase(0, seconds)).toBeCloseTo(0.55);
    expect(strikePhase(seconds * 0.5, seconds * 0.5)).toBeCloseTo(0.05);
    expect(strikePhase(seconds, 0)).toBeLessThan(0.55);
    expect(strikePhase(0.01, seconds, 0.02)).toBeCloseTo(0.55);
  }
});
