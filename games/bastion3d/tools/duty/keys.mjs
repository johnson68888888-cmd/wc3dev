// How the motion files write a performance: tables of keys, and small waves on top.
import { follow } from './pose.mjs';

export const TAU = Math.PI * 2;
export const wave = (t, period, shift = 0) => Math.sin((t / period + shift) * TAU);

/** `b` on top of the pose `a`. */
export const plus = (a, b) =>
  Object.fromEntries(Object.keys(a).map((k) => [k, a[k].map((x, i) => x + (b[k]?.[i] ?? 0))]));

/** Reads a table of keys: each row holds only what changes; a value left out goes on between its neighbours. */
export function table(base, rows, loop) {
  const names = new Set([...Object.keys(base), ...rows.flatMap(([, r]) => Object.keys(r))]);
  const lines = [...names].map((n) => {
    const keys = rows.filter(([, r]) => r[n]).map(([t, r]) => [t, r[n]]);
    return [n, keys.length ? keys : [[0, base[n]]]];
  });
  return (t) => Object.fromEntries(lines.map(([n, keys]) => [n, follow(keys, t, loop)]));
}
