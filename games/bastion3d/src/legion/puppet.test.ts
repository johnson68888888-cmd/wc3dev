// A looping clip keeps moving whatever second it is asked for: one before zero counts on backwards.
import { AnimationClip, Group, Object3D, VectorKeyframeTrack } from 'three/webgpu';
import { expect, test } from 'vitest';
import { Puppet } from './puppet.ts';

function puppet(): { at: (phase: number) => number } {
  const scene = new Group();
  const bone = new Object3D();
  bone.name = 'Hip';
  scene.add(bone);
  const track = new VectorKeyframeTrack('Hip.position', [0, 1, 2], [0, 0, 0, 0, 1, 0, 0, 0, 0]);
  const p = new Puppet({ scene, animations: [new AnimationClip('Idle', 2, [track])] });
  return {
    at(phase) {
      p.pose('Idle', phase, 1);
      return p.root.getObjectByName('Hip')?.position.y ?? -1;
    },
  };
}
test('phases below zero and above one show the same loop', () => {
  const { at } = puppet();
  expect(at(0.25)).toBeCloseTo(0.5);
  expect(at(-0.75)).toBeCloseTo(0.5);
  expect(at(-7.5)).toBeCloseTo(1);
  expect(at(3.25)).toBeCloseTo(0.5);
});
