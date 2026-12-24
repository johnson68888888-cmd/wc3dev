// The star goddess's verses: ice that comes on in lengths, stars that leap from mark to mark, six beats that end in a
// flower of ice.
import { VERSE_BEATS } from '../data/arcane.ts';
import { dice } from '../fx/dice.ts';
import { voltArc } from '../sky/volt.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  dustWave,
  easedTo,
  flash,
  ground,
  HUES,
  iceburst,
  jar,
  leafstorm,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
  VIOLET_BOLT,
} from './spells.ts';

const TAU4 = Math.PI * 2;
type S = Parameters<SignShow>[1];
/** Spikes that shoot up along a length of road, stand and break. */
function hedge(l: Loom, s: S, a: number, long: number, half: number, n: number, high: number, lasts: number): void {
  for (let k = 0; k < n; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 441), dice(k + s.seed, 442), dice(k + s.seed, 443)];
    const f = ((k + d1) / n) * long;
    const wait = (f / Math.max(4, long)) * 0.22;
    const up = easedTo(a, wait, wait + 0.09) * (1 - easedTo(a, lasts + d3 * 0.3, lasts + 0.35 + d3 * 0.3));
    if (up <= 0) continue;
    const side = (d2 - 0.5) * 2 * half;
    const [x, z] = castAhead(s, f, side);
    const tall = high * (0.45 + 0.75 * d3) * (1 - 0.35 * Math.abs(side / half)) * up;
    const lean = side * 0.28;
    const way = [Math.sin(s.yaw) * 0.35 - Math.cos(s.yaw) * lean, 1, Math.cos(s.yaw) * 0.35 + Math.sin(s.yaw) * lean];
    l.ice.put(
      k % 4 ? 'spire' : 'crag',
      ground(x, z, -0.12),
      way,
      d1 * 9,
      tall,
      0.55 + 0.45 * d2,
      0.35 + 1.8 * flash(a - wait, 0.4),
      0,
    );
  }
}
const road: SignShow = (l, s, a) => {
  if (a > 0.7) return;
  // the word that runs ahead of the ice
  const u = span(a, 0, 0.55);
  const head = castAhead(s, 1.5 + s.size * u, 0);
  l.storm.glow(...ground(...head, 0.6), 2.6, HUES.frost, 0.7 * (1 - span(a, 0.5, 0.7)));
  streamer(
    (k) => ground(...castAhead(s, 1 + s.size * u * k, 0), 0.25),
    12,
    0.6,
    HUES.frost,
    0.8 * (1 - span(a, 0.45, 0.7)),
  );
};
const frozen: SignShow = (l, s, a) => {
  if (a > 4.6) return;
  const back = { ...s, x: s.x - Math.sin(s.yaw) * 1.7, z: s.z - Math.cos(s.yaw) * 1.7 };
  l.rime(s.x, s.z, 2.3, easedTo(a, 0, 0.16), easedTo(a, 2.6, 4.6), s.seed);
  if (a < 2.4) hedge(l, back, a, 3.4, 1.35, 9, 1.7 * s.size, 1.5);
  iceburst(l, [s.x, s.y + 0.2, s.z], 7, 6, 0.4, a, s.seed, 1);
  for (let k = 0; k < 3; k++) l.storm.dust(s.x + k - 1, s.y + 0.5, s.z, 2.4, s.seed + k, a / 0.9, [0.42, 0.52, 0.62]);
};
const leapstar: SignShow = (l, s, a) => {
  if (a > 0.7) return;
  const to = [s.x, s.y, s.z] as [number, number, number];
  const from = s.path as unknown as [number, number, number];
  const bow = (u: number): number[] => {
    const p = partWay(from, to, u);
    return [p[0], p[1] + Math.sin(Math.PI * u) * 1.1, p[2]];
  };
  streamer(bow, 12, 0.34, HUES.thunder, 1 - a / 0.45, true);
  if (a < 0.24) voltArc(from, to, l.time, s.seed, 1, 1 - a / 0.26, VIOLET_BOLT);
  l.glint(to, 4.4 * (1 - a * 0.8), HUES.pale, 1.8 * flash(a, 0.4));
  starburst(l, to, 18, 9, 0.5, HUES.thunder, a, s.seed, 0.6);
};
const verse: SignShow = (l, s, a) => {
  if (a > 5) return;
  const n = Math.max(2, Math.ceil(s.size / 2.2));
  for (let k = 0; k < n; k++) {
    const [x, z] = castAhead(s, ((k + 0.5) / n) * s.size, 0);
    l.rime(x, z, VERSE_BEATS.half * 1.25, easedTo(a, k * 0.03, k * 0.03 + 0.16), easedTo(a, 3.4, 5), s.seed + k);
  }
  if (a < 2.6) hedge(l, s, a, s.size, VERSE_BEATS.half * 0.85, Math.ceil(s.size * 1.9), 1.5, 1.9);
  if (a < 0.3) {
    streamer((u) => ground(...castAhead(s, s.size * u * span(a, 0, 0.2), 0), 0.4), 12, 0.8, HUES.frost, 1 - a / 0.3);
    jar(a, 0.025);
  }
};
/** Two stars of thunder race along the whole road. */
const starrun: SignShow = (l, s, a) => {
  if (a > 0.75) return;
  const p = Array.from({ length: 4 }, (_, k) => s.path.slice(k * 3, k * 3 + 3));
  const at = (u: number): [number, number, number] => {
    const v = Math.min(2.999, Math.max(0, u) * 3);
    const q = partWay(p[Math.floor(v)], p[Math.floor(v) + 1], v % 1);
    return [q[0], q[1] + 0.8, q[2]];
  };
  const head = span(a, 0, 0.34);
  const fade = 1 - span(a, 0.34, 0.7);
  streamer((u) => at(head * u), 26, 0.5, HUES.thunder, fade);
  if (head < 1) {
    l.glint(at(head), 4, HUES.pale, 2);
    l.storm.glow(...at(head), 3.4, HUES.thunder, 0.8);
  }
  for (let k = 0; k < 7; k++) {
    if (k / 7 > head) continue;
    voltArc(at(k / 7), at(Math.min(head, (k + 1) / 7)), l.time, s.seed + k * 11, 0.9, fade, VIOLET_BOLT);
    if (k % 2) starburst(l, at(k / 7), 7, 6, 0.4, HUES.thunder, a - k * 0.04, s.seed + k, 0.5);
  }
  jar(a, 0.03);
};
/** The last beat: a flower of ice as wide as the blow, broken from inside. */
const galaxy: SignShow = (l, s, a) => {
  if (a > 5) return;
  const { x, y, z, size } = s;
  jar(a, 0.11, 0.4);
  l.rime(x, z, size * 1.15, easedTo(a, 0, 0.18), easedTo(a, 3.2, 5), s.seed);
  l.storm.glow(x, y + 1.8, z, 11, HUES.frost, 1.4 * flash(a, 0.32));
  l.storm.glow(x, y + 1.6, z, 5, HUES.pale, 1.6 * flash(a, 0.18));
  l.storm.ring(x, y, z, size * 1.15, HUES.frost, s.seed, a / 0.4);
  for (let k = 0; k < 32; k++) {
    const row = k % 3;
    const [d1, d2] = [dice(k + s.seed, 451), dice(k + s.seed, 452)];
    const turn = (k / 32) * TAU4 + row * 0.3;
    const wait = 0.02 + row * 0.05;
    const up = easedTo(a, wait, wait + 0.11) * (1 - easedTo(a, 1.15 + d1 * 0.2, 1.4 + d1 * 0.2));
    const out = 0.7 + row * 1.65;
    const lean = 0.25 + row * 0.42;
    const way = [Math.cos(turn) * lean, 1, Math.sin(turn) * lean];
    const tall = (6.4 - row * 1.4) * (0.7 + 0.45 * d2) * up;
    l.ice.put(
      row === 1 ? 'crag' : 'spire',
      [x + Math.cos(turn) * out, y - 0.2, z + Math.sin(turn) * out],
      way,
      d1 * 9,
      tall,
      1.5 + 1.1 * d2,
      0.5 + 2.2 * flash(a, 0.6),
      0,
    );
  }
  iceburst(l, [x, y + 1.4, z], 60, 14, 0.8, a - 0.04, s.seed, 1.9);
  if (a > 1.2) iceburst(l, [x, y + 2, z], 50, 8, 0.7, a - 1.25, s.seed + 9, 1.6);
  starburst(l, [x, y + 1.5, z], 70, 18, 0.7, HUES.pale, a, s.seed, 1.2);
  leafstorm(l, [x, y + 0.4, z], 18, size * 0.8, 5, a, 0.7 * (1 - easedTo(a, 1.2, 2.2)), 2, s.seed);
  dustWave(l, x, z, size * 1.3, 16, a, s.seed, 1.4);
};
/** The goddess has arrived: her book has burst open and the leaves stand back from her. */
const bloom: SignShow = (l, s, a) => {
  if (a > 1.8) return;
  const { x, y, z } = s;
  jar(a, 0.09, 0.4);
  l.storm.glow(x, y + 3, z, 8, HUES.arcane, flash(a, 0.18));
  l.storm.ring(x, y, z, s.size, HUES.arcane, s.seed, a / 0.6);
  l.storm.ring(x, y, z, s.size * 0.75, HUES.frost, s.seed + 1, (a - 0.1) / 0.6);
  for (let k = 0; k < 60; k++) {
    const [d1, d2] = [dice(k + s.seed, 461), dice(k + s.seed, 462)];
    const out = 1.4 + 7.5 * (1 - Math.exp(-3 * a)) * (0.5 + 0.5 * d2);
    const turn = d1 * TAU4 + a * 0.7;
    l.pages.put(
      [x + Math.cos(turn) * out, y + 1 + 4.5 * d2 + a * (d1 - 0.3), z + Math.sin(turn) * out],
      -turn,
      a * 3 * d1,
      a * 4 * d2,
      0.95 * (1 - easedTo(a, 0.9, 1.8)),
      2.6 - a,
    );
  }
  starburst(l, [x, y + 3, z], 60, 15, 0.7, HUES.star, a, s.seed, 1.1, 3);
};
export const VERSE_SIGNS: Readonly<Record<string, SignShow>> = {
  road,
  frozen,
  leapstar,
  verse,
  starrun,
  galaxy,
  bloom,
};
