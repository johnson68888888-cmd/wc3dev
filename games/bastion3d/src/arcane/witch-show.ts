// The witch's tricks: stars that change places with her, hats that fall out of the sky, a tide of stars that spares
// the way to the true one.
import { HATS } from '../data/arcane.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { laneSpares } from './acts-lord.ts';
import type { Loom } from './loom.ts';
import {
  dustWave,
  easedTo,
  flash,
  ground,
  HUES,
  jar,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

const TAU3 = Math.PI * 2;
/** Second of `hats` at which the tide comes. */
const TIDE = 1.15;
const swap: SignShow = (l, s, a) => {
  if (a > 1.1) return;
  const from = [s.x, s.y, s.z];
  const to = s.path;
  const at = (u: number): number[] => {
    const p = partWay(from, to, u);
    return [p[0], p[1] + Math.sin(Math.PI * u) * 2.6, p[2]];
  };
  const u = span(a, 0, 0.3);
  const fade = 1 - span(a, 0.3, 0.7);
  streamer((k) => at(Math.max(0, u - 0.6) + (u - Math.max(0, u - 0.6)) * k), 14, 0.42, HUES.arcane, fade);
  streamer((k) => at(Math.max(0, u - 0.4) + (u - Math.max(0, u - 0.4)) * k), 12, 0.2, HUES.star, fade);
  if (u < 1) l.glint(at(u), 3, HUES.star, 1.8);
  starburst(l, to, 34, 9, 0.6, HUES.star, a - 0.3, s.seed, 0.8, 5);
  if (a > 0.28) l.storm.ring(to[0], groundY(to[0], to[2]), to[2], 2.6, HUES.arcane, s.seed, (a - 0.28) / 0.4);
};
/** The hat she leaves: it stands for a moment, breathes in, is flattened and gone. */
const hat: SignShow = (l, s, a) => {
  if (a > 0.86) return;
  const grow = easedTo(a, 0, 0.12);
  const swell = 1 + 0.16 * easedTo(a, 0.4, 0.68) + 0.04 * Math.sin(a * 60) * easedTo(a, 0.45, 0.7);
  const flat = 1 - 0.9 * easedTo(a, 0.7, 0.8);
  const fat = swell * (1 + 0.55 * (1 - flat));
  l.wares.HAT.put(
    [s.x, s.y + 0.05, s.z],
    s.yaw,
    0,
    0,
    [1.1 * grow * fat, 1.25 * grow * swell * flat, 1.1 * grow * fat],
    0.5 + 3 * a,
  );
  l.storm.glow(s.x, s.y + 0.5, s.z, 3.4, HUES.arcane, easedTo(a, 0.35, 0.7) * 0.6);
};
const hatburst: SignShow = (l, s, a) => {
  jar(a, 0.03);
  l.storm.ring(s.x, s.y, s.z, s.size, HUES.arcane, s.seed, a / 0.4);
  l.storm.glow(s.x, s.y + 1, s.z, 5, HUES.star, 1.2 * flash(a, 0.25));
  starburst(l, [s.x, s.y + 0.6, s.z], 60, 15, 0.7, HUES.star, a, s.seed, 1, 8);
  starburst(l, [s.x, s.y + 0.6, s.z], 24, 9, 0.9, HUES.arcane, a, s.seed + 3, 0.8, 4);
  dustWave(l, s.x, s.z, s.size, 9, a, s.seed, 0.8);
};
const hats: SignShow = (l, s, a) => {
  if (a > 2.1) return;
  for (let k = 0; k < 3; k++) {
    const [x, , z] = s.path.slice(k * 3, k * 3 + 3);
    great(l, s, a, k, x, z);
  }
  const [tx, , tz] = s.path;
  const way = Math.atan2(tx - s.x, tz - s.z);
  warn(l, s, a, way);
};
/** One great hat: it drops, bites the ground, and the false ones give out before the true one opens. */
function great(l: Loom, s: Parameters<SignShow>[1], a: number, k: number, x: number, z: number): void {
  const falls = HATS.falls[k];
  const y = groundY(x, z);
  const u = span(a, falls - 0.3, falls);
  if (u <= 0) return;
  const since = a - falls;
  const up = 17 * (1 - u * u);
  const bite = since > 0 ? Math.exp(-since * 9) * Math.cos(since * 38) * 0.2 : 0;
  const out = k ? easedTo(a, TIDE - 0.08, TIDE + 0.1) : 0;
  const open = k ? 0 : easedTo(a, TIDE, TIDE + 0.4);
  const gone = k ? 1 - out : 1 - easedTo(a, 1.75, 2.05);
  const stretch = 1 + (1 - u) * 0.35;
  const size = 2.55 * Math.max(0.01, gone);
  l.wares.HAT.put(
    [x, y + up + 0.05 + open * 3.2, z],
    s.yaw + k * 2 + (1 - u) * 5 + open * 4,
    open * -0.5,
    0,
    [size * (1 - bite * 0.6), size * (stretch + bite) * (k ? 1 - out * 0.6 : 1), size * (1 - bite * 0.6)],
    0.7 + (k ? 0.5 : 2.6) * easedTo(a, 0.8, TIDE),
  );
  if (up > 1) streamer((v) => [x, y + up + 4 + 9 * (1 - v), z], 4, 1.1, HUES.arcane, 0.7 * u);
  if (k && out > 0 && out < 1) starburst(l, [x, y + 2, z], 26, 10, 0.7, HUES.arcane, a - TIDE + 0.05, s.seed + k, 0.8);
  // light leaks from under the brim of the true one: the hint
  if (!k && since > 0) l.storm.glow(x, y + 0.4, z, 5, HUES.star, 0.55 * easedTo(a, 0.8, 1) * gone);
}
/** The stage before the tide: its rim, and the way out that stays dark blue and quiet. */
function warn(l: Loom, s: Parameters<SignShow>[1], a: number, way: number): void {
  const on = easedTo(a, 0.1, 0.5) * (1 - span(a, TIDE, TIDE + 0.15));
  if (on <= 0) return;
  const n = 56;
  for (let k = 0; k < n; k++) {
    const turn = (k / n) * TAU3 + a * 0.5;
    const [dx, dz] = [Math.sin(turn) * HATS.r, Math.cos(turn) * HATS.r];
    if (laneSpares(dx, dz, way)) continue;
    l.glint(ground(s.x + dx, s.z + dz, 0.12), 0.55, HUES.star, on * (0.6 + 0.4 * Math.sin(a * 16 + k * 1.9)));
  }
  for (const side of [-1, 1]) {
    const edge = (u: number): number[] =>
      ground(
        s.x + Math.sin(way) * HATS.r * u + Math.cos(way) * HATS.half * side,
        s.z + Math.cos(way) * HATS.r * u - Math.sin(way) * HATS.half * side,
        0.1,
      );
    streamer(edge, 10, 0.09, HUES.frost, on, true);
  }
}
const hatfall: SignShow = (l, s, a) => {
  jar(a, 0.045);
  l.storm.ring(s.x, s.y, s.z, s.size * 1.3, HUES.arcane, s.seed, a / 0.35);
  dustWave(l, s.x, s.z, s.size * 1.5, 14, a, s.seed, 1);
  starburst(l, [s.x, s.y + 0.4, s.z], 16, 8, 0.5, HUES.star, a, s.seed, 0.6);
};
/** Stars pour out from the middle over everything, in three waves, and stop dead along the way out. */
const startide: SignShow = (l, s, a) => {
  if (a > 1.5) return;
  jar(a, 0.08, 0.35);
  const { x, y, z, yaw, size } = s;
  l.storm.glow(x, y + 1.6, z, 6, HUES.arcane, 0.9 * flash(a, 0.22));
  l.storm.glow(x, y + 1.6, z, 5, HUES.star, 1.5 * flash(a, 0.2));
  l.storm.ring(x, y, z, size, HUES.arcane, s.seed, a / 0.5);
  l.storm.ring(x, y, z, size * 0.8, HUES.star, s.seed + 2, (a - 0.08) / 0.5);
  for (let k = 0; k < 210; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 411), dice(k + s.seed, 412), dice(k + s.seed, 413)];
    const t = a - 0.12 * Math.floor(d3 * 3);
    const life = 0.55 + 0.5 * d2;
    if (t < 0 || t > life) continue;
    const turn = d1 * TAU3 + t * 0.9;
    const out = size * (1 - Math.exp(-4.4 * t)) * (0.5 + 0.55 * d2);
    const [dx, dz] = [Math.sin(turn) * out, Math.cos(turn) * out];
    if (laneSpares(dx, dz, yaw)) continue;
    const high = 0.25 + 2.6 * Math.sin(Math.PI * Math.min(1, t / life)) * d3;
    l.glint([x + dx, y + high, z + dz], 0.55 + 0.8 * d3, d3 > 0.55 ? HUES.star : HUES.arcane, 1.8 * (1 - t / life));
  }
  for (let k = 0; k < 30; k++) {
    const turn = (k / 30) * TAU3 + 0.1;
    const far = size * (1 - Math.exp(-5 * a));
    const [cx, cz] = [Math.sin(turn), Math.cos(turn)];
    if (laneSpares(cx * size * 0.6, cz * size * 0.6, yaw)) continue;
    const lag = Math.max(0, far - 3.4);
    streamer(
      (u) => {
        const d = lag + (far - lag) * u;
        return [x + cx * d, y + 0.4 + 0.5 * Math.sin(k * 2.4), z + cz * d];
      },
      4,
      0.22,
      k % 2 ? HUES.arcane : HUES.star,
      1 - span(a, 0.25, 0.6),
    );
  }
  dustWave(l, x, z, size, 18, a, s.seed, 1.1);
};
/** She turns: the brim rises off her into a storm of stars and leaves, with the goddess inside it. */
const turned: SignShow = (l, s, a) => {
  const third = s.path[0] === 1;
  const lasts = third ? 2.4 : 2.2;
  if (a > lasts + 0.8) return;
  const { x, y, z } = s;
  const u = easedTo(a, 0.2, lasts - 0.4) * (1 - easedTo(a, lasts + 0.1, lasts + 0.8));
  const tint = third ? HUES.sun : HUES.arcane;
  l.storm.glow(x, y + 0.6, z, 3 + 2 * u, tint, 0.3 * u);
  leafs(l, s, a, u, third);
  for (let k = 0; k < 5; k++) {
    const at = (v: number): number[] => {
      const turn = (k / 5) * TAU3 + a * (3 + 5 * u) - (1 - v) * 2.6;
      const high = 0.2 + 6.4 * ((v + a * 0.4 + k * 0.2) % 1);
      const out = (3.6 - 1.7 * u) * (0.7 + 0.3 * Math.sin(high));
      return [x + Math.cos(turn) * out, y + 0.3 + 6 * v * u, z + Math.sin(turn) * out];
    };
    streamer(at, 18, 0.24, k % 2 ? tint : HUES.star, u * 0.9);
  }
  for (let k = 0; k < 70; k++) {
    const [d1, d2] = [dice(k + s.seed, 421), dice(k + s.seed, 422)];
    const v = (a * (0.5 + d1) + d2) % 1;
    const turn = d2 * TAU3 + a * 4;
    const out = 1.2 + 4.2 * (1 - v) * (1 - 0.4 * u);
    l.glint(
      [x + Math.cos(turn) * out, y + v * 7, z + Math.sin(turn) * out],
      0.4 + 0.4 * d1,
      k % 3 ? tint : HUES.star,
      u * 1.5 * Math.sin(Math.PI * v),
    );
  }
};
function leafs(l: Loom, s: Parameters<SignShow>[1], a: number, u: number, third: boolean): void {
  const n = third ? 90 : 80;
  for (let k = 0; k < n; k++) {
    const [d1, d2] = [dice(k + s.seed, 431), dice(k + s.seed, 432)];
    const turn = d1 * TAU3 + a * (2.4 + 2 * u);
    const out = 1.5 + 1.5 * d2 + (1 - u) * 4;
    const high = 0.4 + 6.2 * ((d2 + a * 0.3) % 1);
    l.pages.put(
      [s.x + Math.cos(turn) * out, s.y + high, s.z + Math.sin(turn) * out],
      -turn,
      0.2,
      (d1 - 0.5) * 0.9,
      0.75 * u,
      third ? 1 : 0.7,
    );
  }
}
export const WITCH_SIGNS: Readonly<Record<string, SignShow>> = {
  swap,
  hat,
  hatburst,
  hats,
  hatfall,
  startide,
  turn: turned,
};
