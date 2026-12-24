// How the master becomes the next of herself: the storm she goes in, the goddess's arrival out of her book, and the
// crowning of the empress.
import { beatOf, clipOf } from '../data/arcane.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import type { Loom } from './loom.ts';
import { seamUp } from './mage-kit.ts';
import {
  castAhead,
  dustWave,
  easedTo,
  flash,
  HUES,
  iceburst,
  jar,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

const TAU3 = Math.PI * 2;
/** She turns: the brim rises off her into a storm of stars and leaves, with the goddess inside it. */
const turned: SignShow = (l, s, a) => {
  const third = s.path[0] === 1;
  const [old, next] = third ? (['S03A', 'S07'] as const) : (['F1', 'S03A'] as const);
  const change = clipOf(old, 'Change').seconds;
  const lasts = change + beatOf(next, 'Arise', third ? 1 : 0);
  if (a > lasts + 0.15) return;
  const { x, y, z } = s;
  const u = easedTo(a, 0.05, change * 0.8) * (1 - easedTo(a, lasts - 0.05, lasts + 0.15));
  const tint = third ? HUES.sun : HUES.arcane;
  // drawn in to her at the last, so that what breaks out comes from there
  const shut = easedTo(a, lasts - 0.4, lasts);
  const up = seamUp(change - a, s.size);
  if (up !== undefined && a < change + 0.2) hem(l, s, a, up, tint, 1 - easedTo(up, s.size + 1.6, s.size + 3.2));
  leafs(l, s, a, u, shut, third);
  for (let k = 0; k < 5; k++) {
    const at = (v: number): number[] => {
      const turn = (k / 5) * TAU3 + a * (3 + 5 * u) - (1 - v) * 2.6;
      const high = 0.2 + 6.4 * ((v + a * 0.4 + k * 0.2) % 1);
      const out = (3.6 - 1.4 * u) * (1 - 0.6 * shut) * (0.7 + 0.3 * Math.sin(high));
      return [x + Math.cos(turn) * out, y + 0.3 + 6 * v * u, z + Math.sin(turn) * out];
    };
    streamer(at, 18, 0.24, k % 2 ? tint : HUES.star, u * 0.9);
  }
  for (let k = 0; k < 70; k++) {
    const [d1, d2] = [dice(k + s.seed, 421), dice(k + s.seed, 422)];
    const v = (a * (0.5 + d1) + d2) % 1;
    const turn = d2 * TAU3 + a * 4;
    const out = (1.2 + 4.2 * (1 - v) * (1 - 0.4 * u)) * (1 - 0.65 * shut);
    l.glint(
      [x + Math.cos(turn) * out, y + v * 7, z + Math.sin(turn) * out],
      0.4 + 0.4 * d1,
      k % 3 ? tint : HUES.star,
      u * 1.5 * Math.sin(Math.PI * v),
    );
  }
};
/** Light runs round her where the seam is, and sparks fall off it. */
function hem(l: Loom, s: Parameters<SignShow>[1], a: number, up: number, tint: Tint, on: number): void {
  for (let k = 0; k < 3; k++)
    streamer(
      (v) => {
        const turn = (k / 3) * TAU3 + a * 9 + v * 2;
        const r = 1.35 + 0.1 * Math.sin(turn * 3);
        return [s.x + Math.cos(turn) * r, s.y + up + 0.14 * Math.sin(turn * 2 + a * 6), s.z + Math.sin(turn) * r];
      },
      14,
      0.2,
      k ? tint : HUES.pale,
      on,
    );
  for (let k = 0; k < 26; k++) {
    const [d1, d2] = [dice(k + s.seed, 441), dice(k + s.seed, 442)];
    const v = (a * 2.4 + d2) % 1;
    const turn = d1 * TAU3 + a * 5;
    const r = 1.2 + 0.7 * v;
    l.glint(
      [s.x + Math.cos(turn) * r, s.y + up - 1.6 * v * v, s.z + Math.sin(turn) * r],
      0.45,
      tint,
      1.7 * on * (1 - v),
    );
  }
}
function leafs(l: Loom, s: Parameters<SignShow>[1], a: number, u: number, shut: number, third: boolean): void {
  const n = third ? 90 : 80;
  for (let k = 0; k < n; k++) {
    const [d1, d2] = [dice(k + s.seed, 431), dice(k + s.seed, 432)];
    const turn = d1 * TAU3 + a * (2.4 + 2 * u);
    const out = (1.7 + 1.6 * d2 + (1 - u) * 4) * (1 - 0.5 * shut);
    const high = 0.4 + 6.2 * ((d2 + a * 0.3) % 1);
    l.pages.put(
      [s.x + Math.cos(turn) * out, s.y + high, s.z + Math.sin(turn) * out],
      -turn,
      0.2,
      (d1 - 0.5) * 0.9,
      0.75 * Math.min(1, u * 1.6) * (1 - 0.4 * shut),
      third ? 1 : 0.7,
    );
  }
}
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
    const turn = d1 * TAU3 + a * 0.7;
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
/** Ice, leaves and thunder draw together behind her into a disc; it shuts, and she is crowned. */
const gather: SignShow = (l, s, a) => {
  if (a > 0.85) return;
  const [bx, bz] = castAhead(s, -0.75, 1.35);
  const p = [bx, s.y + 4.75, bz];
  const u = easedTo(a, 0, 0.85);
  for (let k = 0; k < 54; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 501), dice(k + s.seed, 502), dice(k + s.seed, 503)];
    const turn = d1 * TAU3 + a * 3 + u * 3;
    const out = (2.4 + 6.5 * d2) * (1 - u) + 1.1;
    const at = [
      p[0] + Math.cos(turn) * out * Math.cos(s.yaw),
      p[1] + Math.sin(turn) * out * (0.6 + 0.4 * u) + (d3 - 0.5) * 3 * (1 - u),
      p[2] - Math.cos(turn) * out * Math.sin(s.yaw),
    ];
    if (k % 3 === 0) l.ice.put('shard', at, [Math.cos(turn), Math.sin(turn), d3], d1 * 9, 0.9, 0.5, 1 + u, 0);
    else if (k % 3 === 1) l.pages.put(at, s.yaw, a * 4, turn, 0.7, 2.4);
    else l.glint(at, 0.9, HUES.thunder, 1.4);
  }
};
const crowned: SignShow = (l, s, a) => {
  if (a > 2.2) return;
  const { x, y, z } = s;
  jar(a, 0.13, 0.5);
  l.storm.glow(x, y + 4.4, z, 7, HUES.sun, 0.9 * flash(a, 0.3));
  l.storm.glow(x, y + 4.4, z, 3.5, HUES.pale, 0.9 * flash(a, 0.14));
  for (let k = 0; k < 2; k++)
    l.storm.ring(x, y, z, s.size * (1.1 - k * 0.3), k === 1 ? HUES.arcane : HUES.sun, s.seed + k, (a - k * 0.09) / 0.7);
  for (let k = 0; k < 18; k++) {
    const turn = (k / 18) * TAU3;
    const near = 1.5 + 5 * (1 - Math.exp(-4 * a));
    const far = near + 4.5 * (1 - span(a, 0.1, 0.8));
    streamer(
      (u) => [
        x + Math.cos(turn) * (near + (far - near) * (1 - u)),
        y + 4.4 + Math.sin(turn * 2) * 0.5,
        z + Math.sin(turn) * (near + (far - near) * (1 - u)),
      ],
      4,
      0.3,
      HUES.sun,
      1 - span(a, 0.2, 0.8),
    );
  }
  starburst(l, [x, y + 4, z], 80, 20, 0.7, HUES.sun, a, s.seed, 1.3, 7);
  iceburst(l, [x, y + 4, z], 26, 11, 0.6, a, s.seed, 1.8);
  dustWave(l, x, z, s.size * 1.2, 20, a, s.seed, 1.4);
};
export const TURNING_SIGNS: Readonly<Record<string, SignShow>> = { turn: turned, bloom, gather, crowned };
