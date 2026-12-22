// Horde combat • execution

import * as T from 'three/webgpu';
import { bell, ease, vector } from './geometry.mjs';
import { bossBook, sat } from './stage.mjs';

const cellSkill = bossBook.F08.R;

function jailClip(punch, press, scale) {
  const { sweep, hammer, finish, seconds } = cellSkill;
  // Time, attack phase, cast phase, weight of attack.
  const keys = jailKeys(sweep, hammer, finish, seconds);
  const frames = Math.round(seconds * 60) + 1;
  const times = Float32Array.from({ length: frames }, (_, i) => i / 60);
  const samples = Array.from(times, (t) => {
    const k = Math.max(
      1,
      keys.findIndex((v) => v[0] >= Math.min(t, seconds)),
    );
    const a = keys[k - 1];
    const b = keys[k];
    const u = sat((t - a[0]) / (b[0] - a[0]));
    const v = u * 0.59 + 0.41 * ease(u);
    return [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * v);
  });
  const target = new T.Quaternion();
  const other = new T.Quaternion();
  const delta = new T.Quaternion();
  const tracks = press.tracks.map((src) => {
    const tr = src.clone();
    const alt = punch.tracks.find((x) => x.name === src.name) || src;
    const size = src.getValueSize();
    const result = new Float32Array(frames * size);
    const base = src.createInterpolant();
    const hit = alt.createInterpolant();
    for (let i = 0; i < frames; i++) {
      const t = times[i];
      const [a, b, w] = samples[i];
      const x = base.evaluate(b * press.duration);
      const y = hit.evaluate(a * punch.duration);
      poseTrack(size, target, x, other, y, w, src, t, delta, result, i, hammer, scale);
    }
    tr.times = times;
    tr.values = result;
    return tr;
  });
  return new T.AnimationClip('Execution', seconds, tracks);
}

export { cellSkill, jailClip };

function jailKeys(sweep, hammer, finish, seconds) {
  return [
    [0, 0, 0, 0],
    [0.26, 0.13, 0.077, 0.42],
    [0.54, 0.24, 0.233, 0.34],
    [0.68, 0.25, 0.267, 0.19],
    [0.87, 0.18, 0.475, 0],
    [0.98, 0.18, 0.515, 0],
    [1.17, 0.18, 0.535, 0],
    [1.53, 0.202, 0.21, 0.79],
    [1.73, 0.337, 0.18, 1],
    [1.819, 0.383, 0.2, 1],
    [sweep, 0.48, 0.22, 1],
    [2.075, 0.57, 0.23, 1],
    [2.2, 0.664, 0.223, 0.89],
    [2.46, 0.71, 0.256, 0.21],
    [2.62, 0.76, 0.311, 0],
    [2.695, 0.76, 0.398, 0],
    [hammer, 0.76, 0.475, 0],
    [2.92, 0.76, 0.514, 0],
    [3.06, 0.76, 0.536, 0],
    [3.27, 0.76, 0.437, 0],
    [3.62, 0.76, 0.31, 0],
    [3.87, 0.76, 0.335, 0],
    [4.023, 0.76, 0.381, 0],
    [4.087, 0.76, 0.418, 0],
    [finish, 0.76, 0.475, 0],
    [4.28, 0.76, 0.505, 0],
    [4.54, 0.76, 0.516, 0],
    [4.75, 0.76, 0.658, 0],
    [4.97, 0.84, 0.763, 0],
    [5.27, 0.92, 0.895, 0],
    [seconds, 1, 1, 0],
  ];
}

function poseTrack(size, target, x, other, y, w, src, t, delta, result, i, hammer, scale) {
  if (size === 4) {
    target.fromArray(x).slerp(other.fromArray(y), w);
    if (src.name === 'Spine01.quaternion' || src.name === 'Waist.quaternion') {
      const twist = 0.18 * bell(t, 1.19, 1.69, 1.76, 1.96) - 0.15 * bell(t, 1.79, 2.05, 2.14, 2.5);
      delta.setFromAxisAngle(vector(0, 1, 0), twist);
      target.multiply(delta);
    }
    target.toArray(result, i * size);
  } else {
    for (let j = 0; j < size; j++) result[i * size + j] = x[j] + w * (y[j] - x[j]);
    if (src.name === 'Hip.position') {
      const flight = sat((t - 3.55) / 0.64);
      const plant = 0.082 * bell(t, hammer - 0.02, hammer + 0.046, hammer + 0.128, hammer + 0.36);
      const takeoff = 0.113 * bell(t, 3.16, 3.43, 3.465, 3.55);
      result[3 * i + 1] +=
        (0.88 * 4 * flight * (1 - flight) - plant - takeoff - 0.125 * bell(t, 4.176, 4.226, 4.435, 4.68)) / scale;
    }
  }
}
