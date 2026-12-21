// The charge runs on the walk's legs while his crown stays on the blow, and lasts exactly as long as the sim's charge.
import { AnimationClip, VectorKeyframeTrack } from 'three/webgpu';
import { expect, test } from 'vitest';
import { HORN_RUSH } from '../data/thornwood-skills.ts';
import { rushClip } from './rush-clip.ts';
import { RUSH_END } from './stag.ts';

const clip = (name: string, y: number) =>
  new AnimationClip(name, 1, [
    new VectorKeyframeTrack('ForeL_Hoof.position', [0, 1], [0, y, 0, 0, y, 0]),
    new VectorKeyframeTrack('tripoHead_1.position', [0, 1], [0, y, 0, 0, y, 0]),
  ]);

test('the charge walks with the legs only, between its two ends', () => {
  const rush = rushClip([clip('Attack', 1), clip('Walk', 5)]);
  const { warn, dash } = HORN_RUSH;
  expect(rush.duration).toBeCloseTo(warn + dash + RUSH_END);
  const at = (track: number, t: number) => rush.tracks[track].InterpolantFactoryMethodLinear().evaluate(t)[1];
  expect(at(0, 0)).toBeCloseTo(1);
  expect(at(0, warn + dash / 2)).toBeCloseTo(5);
  expect(at(0, rush.duration)).toBeCloseTo(1);
  expect(at(1, warn + dash / 2)).toBeCloseTo(1);
});
