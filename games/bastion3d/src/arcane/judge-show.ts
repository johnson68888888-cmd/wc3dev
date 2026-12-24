// The archmages of law and of thunder: panes that give back what was thrown at them, seals drawn together into one
// bolt.
import { dice } from '../fx/dice.ts';
import { crawl, voltArc } from '../sky/volt.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { PANES } from './acts-elite.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  cutShort,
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
  VIOLET_BOLT,
} from './spells.ts';

const TAU5 = Math.PI * 2;
type S = Parameters<SignShow>[1];
type P3 = [number, number, number];
const fist: SignShow = (l, s, a) => {
  if (a > 0.6) return;
  jar(a, 0.035);
  const p = [s.x, s.y, s.z];
  l.storm.glow(s.x, s.y, s.z, 2.6, HUES.arcane, 1.3 * flash(a, 0.2));
  for (let k = 0; k < 12; k++) {
    const turn = (k / 12) * TAU5;
    const u = span(a, 0, 0.3);
    const [side, up] = [Math.cos(turn), Math.sin(turn)];
    const at = (v: number): number[] => {
      const f = s.size * u * (0.4 + 0.6 * v);
      const w = 0.35 + f * 0.42;
      const [x, z] = castAhead(s, f, side * w);
      return [x, Math.max(groundY(x, z) + 0.1, p[1] + up * w), z];
    };
    streamer(at, 5, 0.17, k % 2 ? HUES.arcane : HUES.pale, 1 - span(a, 0.15, 0.45));
  }
  dustWave(l, ...castAhead(s, 1.5, 0), 2.6, 7, a, s.seed, 0.7);
};
const law: SignShow = (l, s, a) => {
  if (a > 0.7) return;
  for (const side of [-1, 1])
    streamer(
      (u) => {
        const turn = s.yaw + side * u * 1.05 * easedTo(a, 0, 0.2);
        return ground(s.x + Math.sin(turn) * s.size, s.z + Math.cos(turn) * s.size, 0.15);
      },
      12,
      0.26,
      HUES.arcane,
      1 - a / 0.7,
    );
  starburst(l, ground(...castAhead(s, s.size, 0), 1.6), 14, 6, 0.4, HUES.arcane, a, s.seed, 0.6);
};
const dent: SignShow = (l, s, a) => {
  if (a > 0.45) return;
  l.glint([s.x, s.y, s.z], 1.9, HUES.pale, 1.4 * flash(a, 0.3));
  starburst(l, [s.x, s.y, s.z], 7, 5, 0.3, HUES.arcane, a, s.seed, 0.45);
};
const brace: SignShow = (l, s, a) => dustWave(l, s.x, s.z, 2.4, 8, a, s.seed, 0.6);
const ram: SignShow = (l, s, a) => {
  if (a > 1) return;
  jar(a, 0.07, 0.3);
  l.storm.glow(s.x, s.y + 1.6, s.z, 5, HUES.arcane, 1.3 * flash(a, 0.25));
  const u = 1 - Math.exp(-6 * a);
  for (let k = 0; k < 16; k++) {
    const turn = s.yaw + (k / 15 - 0.5) * 2.1;
    const [near, far] = [s.size * u * 0.6, s.size * u * 1.15];
    const h = 0.3 + 1.7 * dice(k + s.seed, 541);
    streamer(
      (v) => [
        s.x + Math.sin(turn) * (near + (far - near) * v),
        s.y + h,
        s.z + Math.cos(turn) * (near + (far - near) * v),
      ],
      4,
      0.24,
      k % 2 ? HUES.arcane : HUES.pale,
      1 - span(a, 0.15, 0.5),
    );
    if (k % 2) l.storm.dust(s.x + Math.sin(turn) * far, s.y + 0.6, s.z + Math.cos(turn) * far, 2.4, s.seed + k, a);
  }
};
/** Five panes of his slab rise into their places and turn their faces to the foe. */
function panes(l: Loom, s: S, up: number, heat: number, gone: number): void {
  for (const [k, p] of PANES.entries()) {
    const [x, z] = castAhead(s, p.ahead, p.right);
    const y = groundY(x, z);
    const u = easedTo(up, k === 2 ? 0 : 0.12 * Math.abs(k - 2), 0.5 + 0.12 * Math.abs(k - 2));
    const size = 1.75 * u * (1 - gone);
    l.wares.W05.put(
      [x, y - 1.6 + 3.7 * u + 0.05 * Math.sin(l.time * 2 + k), z],
      s.yaw + p.turn + (1 - u) * 2.4,
      0,
      0,
      size,
      heat,
    );
    if (size > 0.2) l.storm.glow(x, y + 2, z, 2.4, HUES.arcane, 0.16 * heat);
  }
}
const court: SignShow = (l, s, a) => {
  const cut = cutShort(s.path[0]);
  if (a > 1.2 || cut > 0.3) return;
  panes(l, s, easedTo(a, 0, 0.7), 0.6 + 2.4 * easedTo(a, 0.7, 1.2), cut < 0 ? 0 : span(cut, 0, 0.3));
};
const volley: SignShow = (l, s, a) => {
  if (a > 1) return;
  jar(a, 0.09 + 0.05 * s.path[0], 0.35);
  panes(l, s, 1, 3 * (1 - a), easedTo(a, 0.45, 0.8));
  for (const [k, p] of PANES.entries()) {
    const [x, z] = castAhead(s, p.ahead, p.right);
    const from = [x, groundY(x, z) + 1.9, z];
    const [tx, tz] = castAhead({ x, z, yaw: s.yaw + p.turn }, s.size, 0);
    const to = [tx, groundY(tx, tz) + 1.1, tz];
    l.storm.beam(from, to, 1.7 + 1.5 * s.path[0], HUES.arcane, s.seed + k, a / 0.55);
    l.storm.glow(from[0], from[1], from[2], 3.4, HUES.pale, 1.2 * flash(a, 0.25));
    if (a < 0.6) starburst(l, to, 9, 8, 0.45, HUES.arcane, a - 0.05, s.seed + k, 0.6);
  }
};
const finger: SignShow = (l, s, a) => {
  if (a > 0.45) return;
  const to: P3 = [s.x, s.y, s.z];
  const hand = s.path as unknown as P3;
  if (a < 0.24) {
    // from his finger up, and down on them out of the air
    voltArc([s.x + 1.2, s.y + 8.5, s.z - 0.8], to, l.time, s.seed, 1.1, 1 - a / 0.26, VIOLET_BOLT);
    voltArc(
      hand,
      [hand[0] + (s.x - hand[0]) * 0.25, hand[1] + 2.4, hand[2] + (s.z - hand[2]) * 0.25],
      l.time,
      s.seed + 3,
      0.6,
      1 - a / 0.2,
      VIOLET_BOLT,
    );
  }
  l.glint(to, 3.2, HUES.pale, 1.7 * flash(a, 0.3));
  starburst(l, to, 14, 8, 0.4, HUES.thunder, a, s.seed, 0.5, 9);
};
const cage: SignShow = (l, s, a) => {
  if (a > 2.3) return;
  const q = foe(s.path[0]);
  const [x, z] = q ? [q.x, q.z] : [s.x, s.z];
  const y = groundY(x, z);
  const on = easedTo(a, 0, 0.12) * (1 - easedTo(a, 2, 2.3));
  const r = s.size + 0.5 * (1 - easedTo(a, 0, 0.18));
  for (let k = 0; k < 6; k++) {
    const turn = (k / 6) * TAU5 + a * 1.4;
    const foot: P3 = [x + Math.cos(turn) * r, y + 0.05, z + Math.sin(turn) * r];
    voltArc(
      foot,
      [x + Math.cos(turn) * r * 0.25, y + 3.3 * easedTo(a, 0, 0.15), z + Math.sin(turn) * r * 0.25],
      l.time,
      s.seed + k * 13,
      0.62,
      on,
      VIOLET_BOLT,
    );
  }
  for (const h of [0.5, 1.5])
    streamer(
      (u) => [
        x + Math.cos(u * TAU5 - a * 3) * r * (1 - h * 0.18),
        y + h,
        z + Math.sin(u * TAU5 - a * 3) * r * (1 - h * 0.18),
      ],
      18,
      0.08,
      HUES.thunder,
      on,
      true,
    );
  l.storm.glow(x, y + 3, z, 2.4, HUES.thunder, 0.6 * on + flash(a, 0.3));
};
const pierce: SignShow = (l, s, a) => {
  if (a > 0.55) return;
  jar(a, 0.045);
  const [x, z] = castAhead(s, s.size, 0);
  const [from, to]: [P3, P3] = [
    [s.x, s.y, s.z],
    [x, groundY(x, z) + 1.2, z],
  ];
  l.storm.beam(from, to, 1.1, HUES.thunder, s.seed, a / 0.4);
  if (a < 0.3) for (let k = 0; k < 2; k++) voltArc(from, to, l.time, s.seed + k * 17, 1.3, 1 - a / 0.32, VIOLET_BOLT);
  for (let k = 1; k < 6; k++)
    starburst(l, partWay(from, to, k / 6), 5, 6, 0.4, HUES.thunder, a - k * 0.015, s.seed + k, 0.5);
};
const converge: SignShow = (l, s, a) => {
  if (a > 0.9) return;
  const top: P3 = [s.x, s.y + 9, s.z];
  const u = easedTo(a, 0.1, 0.8);
  for (let k = 0; k * 3 < s.path.length; k++) {
    const p = s.path.slice(k * 3, k * 3 + 3) as P3;
    const q = partWay(p, top, u * u);
    voltArc(p, q, l.time, s.seed + k * 7, 0.6, 1 - a / 1.1, VIOLET_BOLT);
    l.glint(q, 1.8, HUES.thunder, 1.6);
  }
  // what was drawn together stands over them as a spear of bolts, point down
  for (let k = 0; k < 6; k++) {
    const turn = k * 1.05 + a * 7;
    const wide = 1.5 * (1 - 0.6 * u);
    const from: P3 = [top[0] + Math.cos(turn) * wide, top[1] + 4 * u, top[2] + Math.sin(turn) * wide];
    voltArc(from, [top[0], top[1] - 2.6 * u, top[2]], l.time, s.seed + k * 5, 0.55 + 0.9 * u, u, VIOLET_BOLT);
  }
  l.glint([top[0], top[1] - 2.6 * u, top[2]], 2.4 * u, HUES.pale, 1.4 * u);
  // where it will come down, told in time
  for (let k = 0; k < 24; k++) {
    const turn = (k / 24) * TAU5 - a * 2;
    l.glint(
      ground(s.x + Math.cos(turn) * s.size, s.z + Math.sin(turn) * s.size, 0.1),
      0.5,
      HUES.thunder,
      easedTo(a, 0, 0.2) * 1.1,
    );
  }
};
const downfall: SignShow = (l, s, a) => {
  if (a > 2) return;
  jar(a, 0.13, 0.45);
  const { x, y, z } = s;
  const power = 2.6 + 1.6 * s.path[0];
  if (a < 0.4) {
    const fade = 1 - a / 0.42;
    voltArc([x, y + 15, z], [x, y, z], l.time, s.seed, power, fade, VIOLET_BOLT);
    voltArc([x + 1, y + 14, z + 1], [x, y, z], l.time, s.seed + 9, power * 0.6, fade, VIOLET_BOLT);
    l.storm.beam([x, y, z], [x, y + 15, z], power * 0.95, HUES.thunder, s.seed, a / 0.42);
  }
  l.storm.glow(x, y + 1.4, z, 11, HUES.thunder, 1.5 * flash(a, 0.32));
  l.storm.glow(x, y + 1.2, z, 5, HUES.pale, 1.7 * flash(a, 0.2));
  l.storm.ring(x, y, z, s.size * 1.2, HUES.thunder, s.seed, a / 0.45);
  for (let k = 0; k < 9; k++) {
    const turn = (k / 9) * TAU5 + dice(k + s.seed, 551);
    const far = s.size * (0.6 + 0.5 * dice(k + s.seed, 552)) * easedTo(a, 0, 0.14);
    const bend = 0.22 + 0.3 * dice(k + s.seed, 553);
    const at = (share: number, off: number): [number, number] => [
      x + Math.cos(turn + off) * far * share,
      z + Math.sin(turn + off) * far * share,
    ];
    const mid = at(0.42, bend);
    const elbow = at(0.7, -bend * 0.5);
    const hot = 1 - easedTo(a, 0.25, 1.3);
    l.crack([x, z], mid, 0.8, HUES.thunder, hot, s.seed + k);
    l.crack(mid, elbow, 0.55, HUES.thunder, hot * 0.9, s.seed + k + 20);
    l.crack(elbow, at(1, bend * 0.3), 0.35, HUES.thunder, hot * 0.8, s.seed + k + 40);
    if (a < 0.6) crawl(mid[0], y + 0.3, mid[1], 0.8, l.time, s.seed + k, 2, 1 - a / 0.6, VIOLET_BOLT);
  }
  starburst(l, [x, y + 0.8, z], 50, 17, 0.6, HUES.thunder, a, s.seed, 1, 12);
  dustWave(l, x, z, s.size * 1.2, 14, a, s.seed, 1.2);
};
export const JUDGE_SIGNS: Readonly<Record<string, SignShow>> = {
  fist,
  law,
  dent,
  brace,
  ram,
  court,
  volley,
  finger,
  cage,
  pierce,
  converge,
  downfall,
};
