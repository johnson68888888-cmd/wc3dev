// What the emperor's two forms move by: wings, a long neck and a tail that answer the trunk late.
import { wave } from '../duty/keys.mjs';
import { pair } from './motion.mjs';

/** Where the closed wings hang (m) while one form becomes the other. */
export const COCOON = { hip: 3.4 };
/** A pair of wings: `up` lifts the arm, `ahead` brings it forward, `open` lifts the blades from the hub. */
export const wingsOf = (name, up, ahead = 0, open = 0) => ({
  ...pair(name, [0, ahead, -up], '1'),
  ...pair(name, [0, ahead * 0.3, -open], '2'),
  ...pair(name, [0, ahead * 0.2, -open * 0.45], '3'),
});
/** The neck bent by `pitch` and turned by `yaw`, shared out over its joints, the head looking `look` further down. */
export const neck = (pitch, yaw = 0, look = 0) => ({
  Neck1: [pitch * 0.4, yaw * 0.25, 0],
  Neck2: [pitch * 0.35, yaw * 0.3, 0],
  Neck3: [pitch * 0.25, yaw * 0.25, 0],
  Head: [look, yaw * 0.2, 0],
});
/** The tail: lifted by `up` at its root and `curl` further out, swung to the left by `yaw`. */
export const tail = (up = 0, yaw = 0, curl = 0) =>
  Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [`Tail${i}`, [i < 3 ? up / 2 : curl / 5, yaw / 7, 0]]));
/** What never rests: breath, a slow sway of the neck, a wave down the tail, the blades settling. */
export function living(t, loop, names) {
  const breath = wave(t, loop / 2);
  const out = {
    Chest: [-1.3 * breath, 0, 0],
    hip: [0, 0.03 * breath, 0],
    Neck1: [1.2 * wave(t, loop / 2, -0.1), 2 * wave(t, loop, -0.05), 0],
    Neck3: [1.2 * wave(t, loop / 2, -0.2), 2.5 * wave(t, loop, -0.12), 0],
  };
  for (const [i, n] of names.entries()) {
    const lag = -0.08 - i * 0.07;
    Object.assign(out, pair(n, [0, 1.5 * wave(t, loop / 2, lag), 2.2 * wave(t, loop / 2, lag)], '1'));
    Object.assign(out, pair(n, [0, 0, 3 * wave(t, loop / 2, lag - 0.08)], '2'));
    Object.assign(out, pair(n, [0, 0, 2 * wave(t, loop / 2, lag - 0.12)], '3'));
  }
  for (let i = 1; i <= 7; i++) out[`Tail${i}`] = [0, (1 + i * 0.35) * wave(t, loop, -i * 0.1), 0];
  return out;
}
/** A shiver of strength held back, `much` 0..1. */
export const strain = (t, much) => ({
  Chest: [much * 0.9 * wave(t, 0.071), 0, much * 0.7 * wave(t, 0.083)],
  Neck2: [much * 1.1 * wave(t, 0.077), 0, 0],
});
/** 0..1 between `from` and `to`, smooth at both ends. */
export const ramp = (t, from, to) => {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
};
