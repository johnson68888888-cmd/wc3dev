// The stag's three casts as clips, made of his own Attack and Walk on the beats of data/stag-beat.ts. In the charge he
// paws the ground, lowers his crown, runs with it held low and tosses it: the legs and the trunk run while neck and
// head keep the blow's pose.
import * as T from 'three/webgpu';
import { type Beats, between, followBeats } from '../data/cast-beat.ts';
import { RUSH_LOW, RUSH_TOSS, STAG_END, STAG_POSE } from '../data/stag-beat.ts';
import { HORN_RUSH } from '../data/thornwood-skills.ts';

/** Clip of each cast, in STAG_CASTS order. */
export const CAST_CLIPS = ['Cast', 'Cast2', 'Cast3'] as const;
/** Neck, head and antlers: the bones that keep the blow's pose during the run. */
const CROWN = /Spine_[34]|Head_|bone_(7|10|11)\b/;
const PAW = /^ForeR_/;
const FPS = 40;
/** Seconds the legs take in and out of the run, and strides on the way. */
const BLEND = 0.07;
const STRIDES = 2;
/** Shares of the Attack clip: crown lowered, and thrown up. */
const LOW = 0.56;
const HIGH = 0.33;
/** The pawing: from, to (s), scrapes. */
const SCRAPE = { from: 0.12, to: 0.78, times: 2 } as const;
const { warn, dash } = HORN_RUSH;

/** `track` with the value `at(t)` writes for each frame of `seconds`. */
function bake(track: T.KeyframeTrack, seconds: number, at: (t: number) => number[]): T.KeyframeTrack {
  const count = Math.round(seconds * FPS) + 1;
  const times = Float32Array.from({ length: count }, (_, i) => i / FPS);
  const values = Array.from(times).flatMap(at);
  return track.getValueSize() === 4
    ? new T.QuaternionKeyframeTrack(track.name, times, values)
    : new T.VectorKeyframeTrack(track.name, times, values);
}

function blend(from: number[], to: number[], k: number): number[] {
  if (k <= 0) return from;
  if (from.length !== 4) return from.map((v, i) => v + (to[i] - v) * k);
  const out = [0, 0, 0, 1];
  T.Quaternion.slerpFlat(out, 0, from, 0, to, 0, k);
  return out;
}

/** The charge on one track; `attack` and `lap` are the lengths of the two clips. */
function rushTrack(track: T.KeyframeTrack, walk: T.KeyframeTrack | undefined, attack: number, lap: number) {
  const strike = track.InterpolantFactoryMethodLinear();
  const legs = walk?.InterpolantFactoryMethodLinear();
  const pose = (share: number) => Array.from(strike.evaluate(share * attack));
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

/** `clip` replayed on `beats` over `seconds`. */
function retime(clip: T.AnimationClip, name: string, beats: Beats, seconds: number): T.AnimationClip {
  const tracks = clip.tracks.map((track) => {
    const from = track.InterpolantFactoryMethodLinear();
    return bake(track, seconds, (t) => Array.from(from.evaluate(Math.min(1, followBeats(beats, t)) * clip.duration)));
  });
  return new T.AnimationClip(name, seconds, tracks);
}

export function castClips(clips: readonly T.AnimationClip[]): T.AnimationClip[] {
  const attack = clips.find((c) => c.name === 'Attack');
  const walk = clips.find((c) => c.name === 'Walk');
  if (!attack || !walk) throw Error('The casts need Attack and Walk');
  const rush = attack.tracks.map((track) =>
    rushTrack(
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
