// The casts last exactly as long as the sim's, and the charge runs on the walk's legs while his crown stays low.
import { AnimationClip, VectorKeyframeTrack } from 'three/webgpu';
import { expect, test } from 'vitest';
import { HORN_RUSH } from '../data/thornwood-skills.ts';
import { castClips } from './cast-clips.ts';
import { castLength } from './stag.ts';

const clip = (name: string, y: number) =>
  new AnimationClip(name, 1, [
    new VectorKeyframeTrack('HindL_Hoof.position', [0, 1], [0, y, 0, 0, y, 0]),
    new VectorKeyframeTrack('tripoHead_1.position', [0, 1], [0, y, 0, 0, y, 0]),
  ]);

test('the charge walks with the legs only, between its two ends', () => {
  const casts = castClips([clip('Attack', 1), clip('Walk', 5)]);
  for (const [k, c] of casts.entries()) expect(c.duration).toBeCloseTo(castLength(k));
  const [, , rush] = casts;
  const { warn, dash } = HORN_RUSH;
  const at = (track: number, t: number) => rush.tracks[track].InterpolantFactoryMethodLinear().evaluate(t)[1];
  expect(at(0, 0)).toBeCloseTo(1);
  expect(at(0, warn + dash / 2)).toBeCloseTo(5);
  expect(at(0, rush.duration)).toBeCloseTo(1);
  expect(at(1, warn + dash / 2)).toBeCloseTo(1);
});
