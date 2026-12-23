// What the bone emperor does: each clip as a few poses (emperor-keys.json) and how hard he goes from one to the next.
// The robe, the arches and the fingers trail behind by themselves. Lengths are the art's unit, times seconds.
import fs from 'node:fs';
import { FLOOR, HAND, REST } from './emperor-rig.mjs';

/** Metres of the world per unit of the art. */
export const SIZE = 15;
const { sin, cos, min, max, PI } = Math;
const EASE = {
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
/** A pose from the resting one; a hand given as `both` counts for either. */
function posed({ both, R, L, ...body } = {}) {
  return { ...REST, ...body, R: { ...HAND, ...both, ...R }, L: { ...HAND, ...both, ...L } };
}
function between(rows, t) {
  const i = rows.findIndex(([at]) => at > t);
  if (i === 0) return rows[0][1];
  if (i < 0) return rows.at(-1)[1];
  const [[t0, a], [t1, b, how = 'io']] = [rows[i - 1], rows[i]];
  return mixed(a, b, EASE[how]((t - t0) / (t1 - t0)));
}
const LAG = 0.11;
/** Adds what hangs on him: cloth and horns swing after the chest, each finger moves a moment after the one before. */
function trailing(at, seconds, loop) {
  const when = (t) => (loop ? ((t % seconds) + seconds) % seconds : max(0, min(seconds, t)));
  return (t) => {
    const p = at(when(t));
    const was = at(when(t - LAG));
    const [run, rise, nodded] = [p.x - was.x, p.y - was.y, p.lean + p.bow - was.lean - was.bow];
    const hand = (s) => ({
      ...p[s],
      curl: p[s].curl.map((_, f) => at(when(t - 0.016 * f))[s].curl[f]),
    });
    return {
      ...p,
      trail: p.trail + 140 * run - nodded * 0.7,
      flare: p.flare - 90 * rise,
      crown: p.crown - nodded * 0.5 + 60 * rise,
      R: hand('R'),
      L: hand('L'),
    };
  };
}
function clip(name, seconds, rows, more = {}) {
  const whole = more.loop ? [...rows, [seconds, rows[0][1]]] : rows;
  return { name, seconds, at: trailing((t) => between(whole, t), seconds, more.loop), ...more };
}
/** The walk: a hand reaches, plants, and draws him past it. */
const GAIT = { seconds: 2.1, planted: 0.64, reach: 0.3 };
const STRIDE = (GAIT.reach / GAIT.planted) * SIZE;
function walkHand(u, side) {
  const held = u < GAIT.planted;
  const swing = held ? 0 : (u - GAIT.planted) / (1 - GAIT.planted);
  const go = EASE.io(swing);
  const x = held ? 0.3 - (GAIT.reach * u) / GAIT.planted : 0.3 - GAIT.reach + GAIT.reach * go;
  const lift = sin(PI * swing) ** 0.8;
  const settle = held ? max(0, 1 - u / 0.1) : 0;
  const curl = held ? 0.06 - 0.14 * settle : 0.1 + 0.42 * sin(PI * min(1, swing * 1.5)) - 0.5 * max(0, swing - 0.72);
  return {
    ...HAND,
    plant: 1,
    at: [x, 0, 0.29 + 0.04 * lift + side * 0],
    up: 0.13 * lift,
    f: [0.55 + 0.35 * lift - 0.3 * (0.15 - x), -0.76 + 0.45 * lift, 0.06],
    d: [0.8 - 0.35 * lift, 0.6 + 0.3 * lift, 0.1],
    curl: [curl * 0.8, curl, curl, curl, curl * 1.1],
    spread: 0.7 - 0.3 * lift,
  };
}
function walk(t) {
  const u = (t / GAIT.seconds) % 1;
  const v = (u + 0.5) % 1;
  // his weight goes over to the planted hand, and drops a little as the other lands
  const over = sin(2 * PI * (u + 0.06));
  const drop = -0.02 * cos(4 * PI * (u - 0.08));
  return posed({
    y: -0.055 + drop,
    lean: 17 + 2.5 * cos(4 * PI * u),
    bow: 7,
    nod: -21,
    roll: 4.5 * over,
    z: 0.022 * over,
    twist: 11 * cos(2 * PI * u),
    look: -9 * cos(2 * PI * u),
    trail: 46,
    crown: 3,
    R: walkHand(u, 1),
    L: walkHand(v, -1),
  });
}
const keyed = Object.entries(JSON.parse(fs.readFileSync(new URL('emperor-keys.json', import.meta.url)))).map(
  ([name, { seconds, rows, ...more }]) =>
    clip(
      name,
      seconds,
      rows.map(({ t, how, ...pose }) => [t, posed(pose), how]),
      more,
    ),
);
const [idle, alert, ...rest] = keyed;
export const MOVES = [
  idle,
  alert,
  { name: 'Walk', seconds: GAIT.seconds, at: trailing(walk, GAIT.seconds, true), loop: true, stride: STRIDE },
  ...rest,
];
export { FLOOR };
