// Clip accents must preserve the rig, original timing and casts, with no discontinuity between loops.
import * as T from 'three/webgpu';
import { expect, test } from 'vitest';
import { GLB_HERO_KEYS } from '../data/hero-glb.ts';
import { shapeClips } from './clip-motion.ts';

function makeClip(name: string): T.AnimationClip {
  const times = Array.from({ length: 61 }, (_, i) => i / 30);
  return new T.AnimationClip(
    name,
    2,
    [
      'head',
      'spine',
      'chest',
      'foot_l',
      'mixamorigRightShoulder',
      'forearm_l',
      'hand_r',
      'mixamorigLeftHandIndex1',
    ].map(
      (bone) =>
        new T.QuaternionKeyframeTrack(
          `${bone}.quaternion`,
          times,
          times.flatMap(() => [0, 0, 0, 1]),
        ),
    ),
  );
}
test.each([...GLB_HERO_KEYS, 'king'] as const)('%s changes only the upper body on idle and attack', (key) => {
  const clips = ['Idle', 'Attack', 'Cast', 'Die'].map(makeClip);
  const before = clips.map((c) => c.clone());
  shapeClips(clips, key);
  for (const [index, c] of clips.entries()) {
    expect(c.duration).toBe(before[index].duration);
    for (const [j, track] of c.tracks.entries()) {
      const raw = before[index].tracks[j];
      expect(track.times).toEqual(raw.times);
      // The baked two-handed grip and the trailing idle blade must stay on their authored paths.
      const fixedGrip = key === 'blademaster' || (key === 'lichking' && c.name === 'Idle');
      const limb = /Shoulder|forearm_|hand_|HandIndex/.test(track.name);
      if (
        (key === 'king' && c.name === 'Attack') ||
        index > 1 ||
        track.name === 'foot_l.quaternion' ||
        (fixedGrip && limb)
      ) {
        expect(track.values).toEqual(raw.values);
        continue;
      }
      expect(track.values).not.toEqual(raw.values);
      const q = new T.Quaternion();
      for (let i = 0; i < track.values.length; i += 4) expect(q.fromArray(track.values, i).length()).toBeCloseTo(1, 5);
      expect(q.angleTo(new T.Quaternion().fromArray(track.values))).toBeLessThan(0.001);
    }
  }
});
