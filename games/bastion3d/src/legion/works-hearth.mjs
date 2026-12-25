// The parts the neutral houses' air is made of: a fire, a chimney, creeping mist, motes, a run of light along a path.
import { dice } from '../fx/dice.ts';
import { at, glow, halo, light, lodLevel, loop, pools, pt, puff } from './works-air.mjs';

const TAU = Math.PI * 2;
export const ember = [1.7, 0.5, 0.06];
export const ore = [1.5, 0.16, 0.03];
export const gold = [1.6, 0.95, 0.24];
export const lamp = [1.5, 0.78, 0.2];
export const amber = [1.5, 0.55, 0.05];
export const gem = [0.1, 1.25, 1.3];
export const sea = [0.08, 0.95, 0.85];
export const pearl = [0.75, 1, 0.95];
export const ghost = [0.12, 0.7, 0.62];
export const moss = [0.5, 1.15, 0.12];
export const dust = [0.95, 0.8, 0.62];
export const steam = [1.1, 0.92, 0.7];
export const spray = [0.75, 1.1, 1.1];
const soot = [0.62, 0.58, 0.55];
export const breath = (t) => 0.62 + 0.38 * Math.sin(t);
export const few = (n) => (lodLevel ? Math.ceil(n / 2) : n);

/** An open fire: two tongues of unlike height, sparks that leave it, and its light. */
export function fire(x, y, z, size, t, a, seed = 0) {
  at(x, y, z);
  const [px, py, pz] = [pt.x, pt.y, pt.z];
  for (let k = 0; k < 2; k++) {
    const lick = 0.86 + 0.14 * Math.sin(t * (3.1 + k) + seed);
    pools.hearth.stand(
      px,
      py - 0.1 * size,
      pz,
      size * (1.1 - k * 0.35),
      size * (1.35 + k * 0.6) * lick,
      0.1,
      seed + k,
      a,
    );
  }
  halo(x, y + size * 0.5, z, ember, size * 2.6, 0.3 * a);
  for (let i = 0; i < few(6); i++) {
    const u = loop(t * 0.55 + dice(i + seed, 31));
    const sway = 0.3 * size * Math.sin(u * 5 + i);
    glow(x + sway, y + size * (0.6 + u * 2.6), z + sway * 0.6, gold, 0.07, a * (1 - u) * 1.6, 1.6);
  }
  light(x, y + size, z, ember, 1.5 * a, 5 + size * 3);
}
/** Smoke of a chimney: it widens, thins and leans off. */
export function chimney(x, y, z, t, a, size = 1, seed = 0) {
  for (let i = 0; i < few(9); i++) {
    const u = loop(t * 0.14 + i / 9 + dice(seed, 3));
    const wide = size * (0.9 + u * 2.4) * (0.5 + 0.5 * a);
    puff(
      x + u * u * 1.7 * size,
      y + u * 3.6 * size,
      z + 0.4 * u * Math.sin(i + seed),
      soot,
      wide,
      i + seed,
      0.1 + u * 0.8,
    );
  }
  for (let i = 0; i < few(4); i++) {
    const u = loop(t * 0.4 + dice(i + seed, 33));
    glow(x + 0.3 * u, y + u * 1.7, z + 0.2 * Math.sin(u * 6 + i), ember, 0.06, a * (1 - u) * 1.5);
  }
}
/** Vapour that creeps along the ground out of a door. */
export function creep(x, y, z, wide, out, t, c, a) {
  for (let i = 0; i < few(8); i++) {
    const u = loop(t * 0.11 + i / 8);
    puff(x + (dice(i, 41) - 0.5) * wide * (1 + u), y + 0.25 + 0.2 * u, z + out * u, c, (1.6 + 2.2 * u) * a, i, u, 0.6);
  }
}
/** Small lights that wander: fireflies, motes of a shrine. */
export function motes(x, y, z, r, high, n, t, c, a) {
  for (let i = 0; i < few(n); i++) {
    const u = loop(t * 0.09 + dice(i, 51));
    const turn = dice(i, 52) * TAU + t * (0.2 + 0.2 * dice(i, 53));
    const far = r * (0.35 + 0.65 * dice(i, 54));
    const k = Math.sin(Math.PI * u) * breath(t * 2.3 + i * 1.7);
    glow(x + Math.cos(turn) * far, y + high * u, z + Math.sin(turn) * far, c, 0.09, a * k * 1.7);
  }
}
/** Light running along a path of points. */
export function run(path, t, c, a, n = 3) {
  const last = path.length - 1;
  for (let i = 0; i < n; i++) {
    const s = loop(t + i / n) * last;
    const k = Math.min(last - 1, Math.floor(s));
    const [p, q] = [path[k], path[k + 1]];
    const m = p.map((v, j) => v + (q[j] - v) * (s - k));
    const on = Math.sin((Math.PI * s) / last) * a;
    glow(m[0], m[1], m[2], c, 0.2, on * 1.8);
    halo(m[0], m[1], m[2], c, 1.1, on * 0.5);
  }
}
