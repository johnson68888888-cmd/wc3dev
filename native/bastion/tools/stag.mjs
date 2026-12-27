// Retiming the existing articulated stag rig against the native attack durations and baked pose curves.

import { readFileSync as read } from 'node:fs';
import * as T from 'three';

const { RUSH_LOW, RUSH_TOSS, STAG_POSE } = JSON.parse(read('native/bastion/data/bake/stag.json'));
export function castClips(clips, skills) {
  const STAG_END = skills.map((skill) => skill.duration);
  const { warn, dash } = skills.at(-1);
  return retimeAll(clips, STAG_END, warn, dash);
}
const between = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
function followBeats(beats, t) {
  for (let i = 1; i < beats.length; i++) {
    const [t1, v1] = beats[i];
    if (t > t1) continue;
    const [t0, v0] = beats[i - 1];
    return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  return t;
}
export const CAST_CLIPS = ['Cast', 'Cast2', 'Cast3'];
const CROWN = /Spine_[34]|Head_|bone_(7|10|11)\b/;
const PAW = /^ForeR_/;
const FPS = 40;
const BLEND = 0.07;
const STRIDES = 2;
const LOW = 0.56;
const HIGH = 0.33;
const SCRAPE = {
  from: 0.12,
  to: 0.78,
  times: 2,
};
function bake(track, seconds, at) {
  const count = Math.round(seconds * FPS) + 1;
  const times = Float32Array.from(
    {
      length: count,
    },
    (_, i) => i / FPS,
  );
  const values = Array.from(times).flatMap(at);
  return track.getValueSize() === 4
    ? new T.QuaternionKeyframeTrack(track.name, times, values)
    : new T.VectorKeyframeTrack(track.name, times, values);
}
function blend(from, to, k) {
  if (k <= 0) return from;
  if (from.length !== 4) return from.map((v, i) => v + (to[i] - v) * k);
  const out = [0, 0, 0, 1];
  T.Quaternion.slerpFlat(out, 0, from, 0, to, 0, k);
  return out;
}
function rushTrack(STAG_END, warn, dash, track, walk, attack, lap) {
  const strike = track.InterpolantFactoryMethodLinear();
  const legs = walk?.InterpolantFactoryMethodLinear();
  const pose = (share) => Array.from(strike.evaluate(share * attack));
  const [rest, low, high] = [pose(0), pose(LOW), pose(HIGH)];
  const run = CROWN.test(track.name) ? undefined : legs;
  const paw = PAW.test(track.name) ? legs : undefined;
  return bake(track, STAG_END[2], (t) => {
    let at = blend(blend(rest, low, followBeats(RUSH_LOW, t)), high, followBeats(RUSH_TOSS, t));
    if (paw) {
      const u = between(SCRAPE.from, SCRAPE.to, t);
      const k = between(0, 0.15, u) * between(1, 0.85, u);
      at = blend(at, Array.from(paw.evaluate(((0.8 + u * SCRAPE.times) % 1) * lap)), k);
    }
    if (!run) return at;
    const k = between(warn, warn + BLEND, t) * between(warn + dash, warn + dash - BLEND, t);
    return blend(at, Array.from(run.evaluate(((STRIDES * between(warn, warn + dash, t)) % 1) * lap)), k);
  });
}
function retime(clip, name, beats, seconds) {
  const tracks = clip.tracks.map((track) => {
    const from = track.InterpolantFactoryMethodLinear();
    return bake(track, seconds, (t) => Array.from(from.evaluate(Math.min(1, followBeats(beats, t)) * clip.duration)));
  });
  return new T.AnimationClip(name, seconds, tracks);
}
function retimeAll(clips, STAG_END, warn, dash) {
  const attack = clips.find((c) => c.name === 'Attack');
  const walk = clips.find((c) => c.name === 'Walk');
  if (!attack || !walk) throw Error('The casts need Attack and Walk');
  const rush = attack.tracks.map((track) =>
    rushTrack(
      STAG_END,
      warn,
      dash,
      track,
      walk.tracks.find((w) => w.name === track.name),
      attack.duration,
      walk.duration,
    ),
  );
  return [
    ...STAG_POSE.map((beats, k) => retime(attack, CAST_CLIPS[k], beats, STAG_END[k])),
    new T.AnimationClip(CAST_CLIPS[2], STAG_END[2], rush),
  ];
}
