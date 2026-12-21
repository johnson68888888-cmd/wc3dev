// The charge as one clip, made of the stag's own Attack and Walk: he lowers his crown, runs with it held low, then
// tosses it. The legs and the trunk run while neck and head keep the blow's pose.
import * as T from 'three/webgpu';
import { HORN_RUSH } from '../data/thornwood-skills.ts';
import { RUSH_END } from './stag.ts';

/** Neck, head and antlers: the bones that keep the blow's pose during the run. */
const CROWN = /Spine_[34]|Head_|bone_(7|10|11)\b/;
const FPS = 40;
/** Seconds the legs take in and out of the run, and strides on the way. */
const BLEND = 0.09;
const STRIDES = 2;
const { warn, dash } = HORN_RUSH;
const ramp = (u: number): number => Math.min(1, Math.max(0, u));

/** How far through Attack he is `t` seconds into the charge. */
function blow(t: number): number {
  if (t < warn) return 0.4 * (1 - (1 - t / warn) ** 2);
  if (t < warn + dash) return 0.4 + (0.1 * (t - warn)) / dash;
  return 0.5 + (0.46 * (t - warn - dash)) / RUSH_END;
}

/** `track` of the blow, running along `walk` between its two ends; without `walk` it keeps the blow's pose. */
function mixTrack(track: T.KeyframeTrack, attack: number, lap: number, walk?: T.KeyframeTrack): T.KeyframeTrack {
  const size = track.getValueSize();
  const count = Math.round((warn + dash + RUSH_END) * FPS) + 1;
  const times = new Float32Array(count);
  const values: number[] = Array(count * size).fill(0);
  const strike = track.InterpolantFactoryMethodLinear();
  const run = walk?.InterpolantFactoryMethodLinear();
  for (let i = 0; i < count; i++) {
    const t = i / FPS;
    times[i] = t;
    const from = Array.from(strike.evaluate(blow(t) * attack));
    const to = run ? Array.from(run.evaluate(((STRIDES * ramp((t - warn) / dash)) % 1) * lap)) : from;
    const k = ramp((t - warn) / BLEND) * ramp((warn + dash - t) / BLEND);
    if (size === 4) T.Quaternion.slerpFlat(values, i * 4, from, 0, to, 0, k);
    else for (let j = 0; j < size; j++) values[i * size + j] = from[j] + (to[j] - from[j]) * k;
  }
  return size === 4
    ? new T.QuaternionKeyframeTrack(track.name, times, values)
    : new T.VectorKeyframeTrack(track.name, times, values);
}

export function rushClip(clips: readonly T.AnimationClip[]): T.AnimationClip {
  const attack = clips.find((c) => c.name === 'Attack');
  const walk = clips.find((c) => c.name === 'Walk');
  if (!attack || !walk) throw Error('The charge needs Attack and Walk');
  const tracks = attack.tracks.map((track) => {
    const legs = CROWN.test(track.name) ? undefined : walk.tracks.find((w) => w.name === track.name);
    return mixTrack(track, attack.duration, walk.duration, legs);
  });
  return new T.AnimationClip('Rush', warn + dash + RUSH_END, tracks);
}
