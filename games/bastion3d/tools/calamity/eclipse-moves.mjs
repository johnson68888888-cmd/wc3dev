// What the fallen emperor does: eclipse-keys.mjs played through. His wings answer everything the rest of him does a
// moment late, each joint later than the one before it.
import { KEYS } from './eclipse-life.mjs';
import { REST, WINGED } from './eclipse-rig.mjs';

/** Metres of the world per unit of the art. */
export const SIZE = 17;
const { max, min, PI } = Math;
const EASE = {
  line: (u) => u,
  /** Gathers and lets go: a blow. */
  in: (u) => u ** 3,
  out: (u) => 1 - (1 - u) ** 3,
  io: (u) => u * u * (3 - 2 * u),
  /** Past the mark and back. */
  over: (u) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2,
};
const mixed = (a, b, u) => {
  if (typeof a === 'number') return a + (b - a) * u;
  if (Array.isArray(a)) return a.map((v, i) => v + (b[i] - v) * u);
  return Object.fromEntries(Object.keys(a).map((k) => [k, mixed(a[k], b[k], u)]));
};
function between(rows, t) {
  const i = rows.findIndex(([at]) => at > t);
  if (i < 0) return rows.at(-1)[1];
  const [[t0, a], [t1, b, how = 'io']] = [rows[i - 1], rows[i]];
  return mixed(a, b, EASE[how]((t - t0) / (t1 - t0)));
}
const LAG = 0.055;
function trailing(rows, seconds, loop) {
  const at = (t) => between(rows, loop ? ((t % seconds) + seconds) % seconds : max(0, min(seconds, t)));
  // the air holds the wings back: rising presses them down, going on sweeps them behind
  const wings = (t) => {
    const [p, was] = [at(t), at(t - 0.09)];
    const [run, rise] = [max(-0.1, min(0.1, p.x - was.x)), max(-0.12, min(0.12, p.y - was.y))];
    const own = Object.fromEntries(WINGED.map((k) => [k, p[k]]));
    return {
      ...own,
      lift: p.lift.map((v) => v - 150 * rise),
      fore: p.fore.map((v) => v - 130 * run),
      curl: p.curl.map((v) => v - 60 * run),
    };
  };
  return (t) => ({ ...at(t), late: [0, 1, 2, 3, 4].map((k) => wings(t - LAG * k)) });
}
export const MOVES = Object.entries(KEYS).map(([name, { seconds, rows, loop, stride, hits }]) => {
  const whole = rows.map(([t, pose, how]) => [t, { ...REST, ...pose }, how]);
  if (loop) whole.push([seconds, whole[0][1]]);
  return {
    name,
    seconds,
    at: trailing(whole, seconds, loop),
    loop,
    ...(stride && { stride: stride * SIZE }),
    ...(hits && { hits, point: 'Blade' }),
  };
});
/** How far his own clock runs in one round of a loop. */
export const ROUND = (2 * PI) / 1.6;
