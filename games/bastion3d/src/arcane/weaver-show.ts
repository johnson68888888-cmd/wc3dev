// The weaver's rifts and masks, and what two elements do where they meet.

import { dice } from '../fx/dice.ts';
import { voltArc } from '../sky/volt.ts';
import { groundY } from '../world/heights.ts';
import {
  castAhead,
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

const TAU6 = Math.PI * 2;
/** Threads of both colours from one point to another, gathering or letting go. */
function threads(a: readonly number[], b: readonly number[], n: number, on: number, seed: number, t: number): void {
  for (let k = 0; k < n; k++) {
    const pale = k % 2 === 0;
    const bow = (dice(k + seed, 561) - 0.5) * 2.4;
    const turn = dice(k + seed, 562) * TAU6;
    streamer(
      (u) => {
        const p = partWay(a, b, u);
        const w = Math.sin(Math.PI * u) * bow * (1 + 0.15 * Math.sin(t * 5 + k));
        return [p[0] + Math.cos(turn) * w, p[1] + Math.abs(w) * 0.5, p[2] + Math.sin(turn) * w];
      },
      12,
      pale ? 0.045 : 0.075,
      pale ? [1.5, 1.45, 1.3] : [0.42, 0.2, 1],
      on,
      true,
    );
  }
}
/** Her masks go out to both sides and a rift opens where each comes to stand. */
const masks: SignShow = (l, s, a) => {
  if (a > 0.9) return;
  for (const [k, side] of [-1, 1].entries()) {
    const at = ground(...castAhead(s, 0.4, side * 2.6), 0);
    const open = easedTo(a, 0, 0.2) * (1 - easedTo(a, 0.5, 0.85));
    l.gate(at, 2.6, 4.2, open, k === 1, s.seed + k);
    threads([s.x, s.y + 2.6, s.z], [at[0], at[1] + 2.2, at[2]], 5, 1 - span(a, 0.3, 0.8), s.seed + k * 9, a);
    starburst(l, [at[0], at[1] + 2, at[2]], 16, 6, 0.45, k ? HUES.pale : HUES.arcane, a - 0.1, s.seed + k, 0.7, 2);
  }
};
const gate: SignShow = (l, s, a) => {
  if (a > 1.35) return;
  const open = easedTo(a, 0, 0.45) * (1 - easedTo(a, 0.95, 1.35));
  l.gate([s.x, s.y, s.z], 3.6, 5.2, open, s.seed % 2 === 0, s.seed);
  for (let k = 0; k < 12; k++) {
    const turn = dice(k + s.seed, 571) * TAU6;
    const u = (a * 1.4 + dice(k + s.seed, 572)) % 1;
    l.glint(
      [s.x + Math.cos(turn) * 2.4 * (1 - u), s.y + 2.5 + Math.sin(turn) * 2.8 * (1 - u), s.z],
      0.5,
      HUES.arcane,
      open * 1.2 * Math.sin(Math.PI * u),
    );
  }
};
const phantom: SignShow = (l, s, a) => {
  if (a > 1.2) return;
  const on = easedTo(a, 0, 0.2) * (1 - easedTo(a, 0.85, 1.2));
  for (const side of [-1, 1]) {
    const p = ground(...castAhead(s, -0.3, side * 1.6), 0.4);
    l.gate(p, 1.5, 3.2, on, side > 0, s.seed + side);
  }
  leafstorm(l, [s.x, s.y + 0.4, s.z], 8, 1.7, 3, a, 0.4 * on, 2, s.seed);
};
const fade: SignShow = (l, s, a) => {
  if (a > 0.8) return;
  for (let k = 0; k < 26; k++) {
    const [d1, d2] = [dice(k + s.seed, 581), dice(k + s.seed, 582)];
    const turn = d1 * TAU6 + a;
    const out = 0.3 + a * 1.4 * d2;
    l.glint(
      [s.x + Math.cos(turn) * out, s.y + s.size * d2 + a * 1.6, s.z + Math.sin(turn) * out],
      0.42,
      k % 2 ? HUES.arcane : HUES.pale,
      1.3 * (1 - a / 0.8),
    );
  }
};
const snip: SignShow = (_l, s, a) => {
  if (a > 0.25) return;
  for (const k of [-1, 1])
    streamer(
      (u) => [
        s.x + (u - 0.5) * 1.8 * Math.cos(s.yaw),
        s.y + (u - 0.5) * 1.6 * k,
        s.z + (u - 0.5) * 1.8 * Math.sin(s.yaw),
      ],
      6,
      0.09,
      HUES.pale,
      1 - a / 0.25,
      true,
    );
};
/** A rift under every friend far off, and the great pair beside her that they will come out of. */
const rifts: SignShow = (l, s, a) => {
  if (a > 1.6) return;
  const open = easedTo(a, 0.1, 0.7) * (1 - easedTo(a, 1.25, 1.6));
  for (const side of [-1, 1]) {
    const p = ground(...castAhead(s, -1.2, side * 3.4), 0);
    l.gate(p, 4.6, 7.4, open, side > 0, s.seed + side);
    threads([s.x, s.y + 3.2, s.z], [p[0], p[1] + 3.6, p[2]], 6, open, s.seed + side * 7, a);
  }
  for (let k = 0; k * 3 < s.path.length; k++) {
    const p = s.path.slice(k * 3, k * 3 + 3);
    l.gate(p, 1.9, 3.3, easedTo(a, 0.3 + k * 0.03, 0.8) * (1 - easedTo(a, 1.12, 1.35)), k % 2 === 0, s.seed + k);
  }
};
const muster: SignShow = (l, s, a) => {
  if (a > 1.2) return;
  jar(a, 0.05);
  l.storm.ring(s.x, s.y, s.z, s.size, HUES.arcane, s.seed, a / 0.6);
  l.storm.ring(s.x, s.y, s.z, s.size * 0.8, HUES.dawn, s.seed + 1, (a - 0.12) / 0.6);
  l.storm.glow(s.x, s.y + 2.5, s.z, 7, HUES.arcane, flash(a, 0.4));
  starburst(l, [s.x, s.y + 2, s.z], 36, 11, 0.5, HUES.pale, a, s.seed, 1, 2);
};
const homecome: SignShow = (l, s, a) => {
  if (a > 1.4) return;
  l.gate([s.x, s.y, s.z], s.size, s.size * 1.35, 1 - easedTo(a, 0.1, 0.5), s.seed % 2 === 0, s.seed);
  const on = 1 - a / 1.4;
  for (let k = 0; k < 12; k++) {
    const u = (a * 0.8 + k / 12) % 1;
    const turn = k * 2.4 + a * 2.5;
    l.glint([s.x + Math.cos(turn) * 0.7, s.y + u * 2.4, s.z + Math.sin(turn) * 0.7], 0.4, HUES.dawn, on * 1.3);
  }
};
/** Frost meets thunder: the ice on them carries it, and is blown off. */
const conduct: SignShow = (l, s, a) => {
  if (a > 1.1) return;
  const y = groundY(s.x, s.z);
  if (a < 0.3)
    for (let k = 0; k < 4 + s.size / 2; k++) {
      const turn = dice(k + s.seed, 611) * TAU6;
      const far = s.size * (0.5 + 0.4 * dice(k + s.seed, 612));
      voltArc(
        [s.x, s.y, s.z],
        [s.x + Math.cos(turn) * far, y + 0.2, s.z + Math.sin(turn) * far],
        l.time,
        s.seed + k * 5,
        0.5 + s.size * 0.08,
        1 - a / 0.32,
        VIOLET_BOLT,
      );
    }
  l.storm.glow(s.x, s.y, s.z, s.size * 1.2, HUES.thunder, 1.1 * flash(a, 0.22));
  iceburst(l, [s.x, s.y, s.z], 5 + s.size * 2, 7 + s.size * 0.6, 0.3 + s.size * 0.05, a, s.seed, 1.1);
};
/** Frost meets fire: a hard white cloud that throws them back. */
const steam: SignShow = (l, s, a) => {
  if (a > 1.6) return;
  const n = 5 + Math.round(s.size * 1.6);
  for (let k = 0; k < n; k++) {
    const turn = (k / n) * TAU6 + s.seed;
    const out = s.size * 0.8 * (1 - Math.exp(-4 * a));
    l.storm.dust(
      s.x + Math.cos(turn) * out,
      s.y + 0.2 + a * 1.5,
      s.z + Math.sin(turn) * out,
      s.size * 0.75 + a,
      s.seed + k,
      a / 1.5,
      [0.62, 0.66, 0.7],
    );
  }
  l.storm.ring(s.x, groundY(s.x, s.z), s.z, s.size, HUES.pale, s.seed, a / 0.35);
  l.storm.glow(s.x, s.y, s.z, s.size, HUES.fire, 0.8 * flash(a, 0.2));
};
/** Six lights are full: they leave her and meet overhead. */
const six: SignShow = (l, s, a) => {
  if (a > 0.75) return;
  const u = easedTo(a, 0, 0.6);
  for (let k = 0; k < 6; k++) {
    const turn = (k / 6) * TAU6 + a * (3 + 8 * u);
    const r = 1.6 * (1 - u) + 0.1;
    l.glint([s.x + Math.cos(turn) * r, s.y + 1.5 + u * 2.4, s.z + Math.sin(turn) * r], 1.4, HUES.star, 1.8);
  }
  l.storm.glow(s.x, s.y + 3.9, s.z, 1 + 3 * u, HUES.star, 1.2 * u);
};
const replay: SignShow = (l, s, a) => {
  if (a > 0.7) return;
  jar(a, 0.07, 0.3);
  const u = span(a, 0, 0.12);
  streamer((k) => partWay(s.path, [s.x, s.y + 1, s.z], u * k), 10, 0.5, HUES.star, 1 - a / 0.5);
  l.storm.ring(s.x, s.y, s.z, s.size, HUES.star, s.seed, a / 0.5);
  starburst(l, [s.x, s.y + 1, s.z], 40, 14, 0.6, HUES.star, a - 0.08, s.seed, 0.8, 8);
};
const arrival: SignShow = (l, s, a) => {
  if (a > 1) return;
  l.storm.ring(s.x, s.y, s.z, s.size * 0.7, HUES.arcane, s.seed, a / 0.5);
  starburst(l, [s.x, s.y + s.size / 2, s.z], 24, 6, 0.45, HUES.arcane, a, s.seed, 0.9, 1);
};
export const COURT_SIGNS: Readonly<Record<string, SignShow>> = {
  masks,
  gate,
  phantom,
  fade,
  snip,
  rifts,
  muster,
  homecome,
  conduct,
  steam,
  six,
  replay,
  arrive: arrival,
};
