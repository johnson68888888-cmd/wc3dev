// What the machines' motion files share: pairs of limbs, gaits, and a body that rides on its legs.
import { tread } from '../duty/biped.mjs';
import { TAU, wave } from '../duty/keys.mjs';

/** The same turn on both sides, mirrored: pitch, yaw towards the middle, roll outwards. */
export const pair = (name, [p = 0, y = 0, r = 0], tail = '') => ({
  [`${name}R${tail}`]: [p, y, r],
  [`${name}L${tail}`]: [p, -y, -r],
});
/** The same place for both hands or feet: ahead, up, out, toes up, toes out. */
export const twins = (name, [x = 0, y = 0, z = 0, toes = 0, out = 0]) => ({
  [`${name}R`]: [x, y, z, toes, -out],
  [`${name}L`]: [x, y, -z, toes, out],
});
/** One leg of a gait at phase `u`, `side` metres out of its resting place. */
export function step(u, gait, side = 0, out = 0) {
  const [x, y, toes] = tread(u, gait);
  return [x, y, side, toes, out];
}
/** Weight falling onto a foot `n` times a round: a short sag after each landing. */
export const thud = (u, n = 2) => {
  const v = (((u * n) % 1) + 1) % 1;
  return Math.exp(-(((v - 0.12) / 0.1) ** 2));
};
export const swing = (u, shift = 0) => Math.sin((u + shift) * TAU);
/** A wave running down a chain of `n` bones `name`1.. : yaw `much`, pitch `rise`, one round in `loop` seconds. */
export const ripple = (name, n, t, loop, much, rise = 0, lift = 0) =>
  Object.fromEntries(
    Array.from({ length: n }, (_, i) => [
      `${name}${i + 1}`,
      [lift + rise * wave(t, loop / 2, -i * 0.1), much * (0.6 + i * 0.15) * wave(t, loop, -i * 0.12), 0],
    ]),
  );
/** Values of two keys added up, whichever of them has a name. */
export function add(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = v.map((x, i) => x + (a[k]?.[i] ?? 0));
  return out;
}
export const loopOf = (name, seconds, key, more = {}) => ({ name, seconds, loop: true, key, ...more });
export const once = (name, seconds, key, more = {}) => ({ name, seconds, loop: false, key, ...more });
