// Shares the weight of a robe out to hanging strips of bones.
import { ease } from '../duty/pose.mjs';

const add = (w, i, x) => x > 0 && w.set(i, (w.get(i) ?? 0) + x);

/** Takes `share` of the weight that the bones `from` have in `w` and gives it to `to`: [bone index, part]. */
export function hand(w, from, share, to) {
  let sum = 0;
  for (const i of from) {
    const x = w.get(i);
    if (!x) continue;
    w.set(i, x * (1 - share));
    sum += x * share;
  }
  for (const [i, part] of to) add(w, i, sum * part);
}

/** Which folds of a strip `${name}1..n` hold a point at height `y`; `joints`: the heights of its bones. */
export function folds(at, name, joints, y) {
  const down = joints.map((h, k) => (k ? ease(h + 0.09, h - 0.09, y) : 1));
  return joints.map((_, k) => [at.get(`${name}${k + 1}`), down[k] * (1 - (down[k + 1] ?? 0))]);
}

/** The shares of strips R, M and L for a point `z` metres to the right, `half` from the middle one. */
export function across(z, half) {
  const u = Math.min(1, Math.max(-1, z / half));
  return Object.entries({ R: Math.max(0, u), M: 1 - Math.abs(u), L: Math.max(0, -u) });
}

/** Bones of a strip and its chain for the simulation. */
export function strip(name, parent, points, how) {
  const bones = points.slice(0, -1).map((p, k) => [`${name}${k + 1}`, k ? `${name}${k}` : parent, p]);
  return { bones, chain: { bones: bones.map(([n]) => n), tip: points.at(-1), ...how } };
}
