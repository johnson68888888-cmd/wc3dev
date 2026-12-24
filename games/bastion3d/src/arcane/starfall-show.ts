// The high tower's sentence: a constellation drawn over the thickest crowd, its stars falling one by one, and the
// greatest of them last.
import { SENTENCE } from '../data/arcane-lab.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { rends, rubble } from './debris.ts';
import type { Loom } from './loom.ts';
import {
  dustWave,
  easedTo,
  flash,
  ground,
  HUES,
  iceburst,
  jar,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';
import { starSpot } from './spire-acts.ts';

const TAU9 = Math.PI * 2;
type S = Parameters<SignShow>[1];
const nodes = (s: S): number[][] =>
  Array.from({ length: SENTENCE.stars }, (_, k) => {
    const [x, z] = starSpot(s.x, s.z, k);
    return [x, s.y + 14 + 2.5 * dice(k + s.seed, 781), z];
  });
/** Star `k` as it comes down with its tail; `u` 0..1 of its fall. */
function plunge(l: Loom, from: readonly number[], to: readonly number[], u: number, wide: number, on: number): void {
  const at = (v: number): number[] => partWay(from, to, Math.max(0, u - (1 - v) * 0.5) ** 1.7);
  const [x, y, z] = at(1);
  l.ice.put('crag', [x, y - 0.6, z], [0.1, 1, 0.15], u * 9, 2.6, 2.2, 2.2, 0);
  l.glint([x, y, z], 6, HUES.star, 1.5 * on);
  streamer(at, 12, wide, HUES.arcane, 0.9 * on);
  streamer(at, 12, wide * 0.42, HUES.star, on);
}
/** It gathers over them while the small ones fall, hangs for a breath and drops. */
function great(l: Loom, s: S, a: number, end: number): void {
  const g = easedTo(a, SENTENCE.warns, end - 0.5);
  const drop = span(a, end - 0.28, end) ** 2;
  const at = [s.x, s.y + 16.5 * (1 - drop) + 1, s.z];
  if (g <= 0 || a >= end) return;
  l.ice.put('crag', [at[0], at[1] - 3 * g, at[2]], [0.1, 1, 0.1], a * 1.5, 6.5 * g, 4.5 * g, 1.4 + g, 0);
  l.storm.glow(at[0], at[1], at[2], 7 * g, HUES.arcane, 0.7 * g);
  l.glint(at, 15 * g, HUES.star, 1.1 * g);
  for (let k = 0; k < 26; k++) {
    const v = (a * 1.7 + k / 26) % 1;
    const turn = dice(k + s.seed, 791) * TAU9;
    const out = (1 - v) * 11;
    l.glint(
      [at[0] + Math.cos(turn) * out, at[1] + (dice(k, 792) - 0.6) * out, at[2] + Math.sin(turn) * out],
      0.8,
      HUES.star,
      1.4 * v * g * (1 - drop),
    );
  }
  if (drop > 0) streamer((v) => [at[0], at[1] + (1 - v) * 16 * drop, at[2]], 8, 2.2, HUES.arcane, 0.8);
}
/** How far it will reach. */
function rimOf(l: Loom, s: S, a: number, end: number): void {
  const edge = easedTo(a, 0, 0.25) * (1 - span(a, end - 0.05, end));
  for (let k = 0; k < 64; k++) {
    const turn = (k / 64) * TAU9 + a * 0.5;
    l.glint(
      ground(s.x + Math.cos(turn) * s.size, s.z + Math.sin(turn) * s.size, 0.12),
      0.7,
      k % 4 ? HUES.arcane : HUES.star,
      edge * 1.2,
    );
  }
}
/** Stars light up over the crowd one by one, lines join them into a figure, and they fall; the last is the greatest. */
const omen: SignShow = (l, s, a) => {
  const { warns, stars, apart, last } = SENTENCE;
  const end = warns + stars * apart + last;
  if (a > end + 0.1) return;
  const all = nodes(s);
  const sky = [s.x, s.y + 17, s.z];
  const shot = (k: number): number[] => {
    const p = partWay(s.path, sky, k);
    return [p[0], p[1] + Math.sin(Math.PI * k) * 6, p[2]];
  };
  const u = span(a, 0, 0.4);
  streamer(
    (k) => shot(Math.max(0, u - 0.5) + (u - Math.max(0, u - 0.5)) * k),
    14,
    1.1,
    HUES.arcane,
    1 - span(a, 0.4, 0.7),
  );
  for (const [k, p] of all.entries()) {
    const lit = easedTo(a, 0.3 + k * 0.07, 0.42 + k * 0.07);
    const falls = warns + k * apart;
    if (a < falls - 0.2)
      l.glint(p, (3.4 + 1.6 * flash(a - 0.3 - k * 0.07, 0.4)) * lit, k % 3 ? HUES.arcane : HUES.star, 1.8 * lit);
    const q = all[(k + 1) % stars];
    const drawn = easedTo(a, 0.4 + k * 0.07, 0.55 + k * 0.07);
    if (a < falls) streamer((v) => partWay(p, q, v * drawn), 5, 0.13, HUES.arcane, 0.9 * drawn, true);
    if (a > falls - 0.2 && a < falls) plunge(l, p, [p[0], s.y, p[2]], span(a, falls - 0.2, falls), 0.75, 1);
  }
  rimOf(l, s, a, end);
  great(l, s, a, end);
};
const doom: SignShow = (l, s, a) => {
  if (a > 1.8) return;
  jar(a, 0.07, 0.2);
  l.storm.glow(s.x, s.y + 1.2, s.z, s.size * 1.5, HUES.arcane, flash(a, 0.25));
  l.storm.ring(s.x, s.y, s.z, s.size * 1.1, HUES.arcane, s.seed, a / 0.4);
  rends(l, s, 5, s.size, HUES.arcane, a, 1.8);
  rubble(l, s, 8, 8, 0.45, a, 0);
  starburst(l, [s.x, s.y + 0.8, s.z], 24, 13, 0.6, HUES.star, a, s.seed, 0.9, 11);
  dustWave(l, s.x, s.z, s.size * 1.2, 6, a, s.seed, 1);
};
const cataclysm: SignShow = (l, s, a) => {
  if (a > 4) return;
  jar(a, 0.42, 0.6);
  const { x, y, z, size } = s;
  l.storm.glow(x, y + 2.5, z, size * 1.5, HUES.arcane, 1.3 * flash(a, 0.4));
  l.storm.glow(x, y + 2, z, size * 0.7, HUES.star, 1.4 * flash(a, 0.22));
  l.storm.ring(x, y, z, size * 1.15, HUES.arcane, s.seed, a / 0.3);
  rends(l, s, 13, size * 1.25, HUES.arcane, a, 4);
  // a crown of light is thrown up round the crater
  for (let k = 0; k < 18 && a < 0.75; k++) {
    const turn = (k / 18) * TAU9;
    const out = size * (0.2 + 0.55 * easedTo(a, 0, 0.35));
    const [px, pz] = [x + Math.cos(turn) * out, z + Math.sin(turn) * out];
    const d = Math.hypot(0.75, 1);
    const long = 10 * Math.sin(Math.PI * Math.min(1, a / 0.75) ** 0.45) * (0.7 + 0.6 * dice(k + s.seed, 795));
    l.storm.jet(
      px,
      groundY(px, pz),
      pz,
      (Math.cos(turn) * 0.75) / d,
      1 / d,
      (Math.sin(turn) * 0.75) / d,
      long,
      3.6,
      HUES.arcane,
      s.seed + k,
      a * 0.9,
    );
  }
  rubble(l, s, 48, 17, 1.05, a, 0);
  iceburst(l, [x, y + 1.5, z], 26, 16, 0.9, a, s.seed, 1.9);
  starburst(l, [x, y + 1.5, z], 110, 25, 0.85, HUES.star, a, s.seed, 1.6, 10);
  dustWave(l, x, z, size * 1.8, 20, a, s.seed, 1.9);
  for (let k = 0; k < 6; k++)
    l.storm.fire.plume(x + 3 * Math.cos(k), y, z + 3 * Math.sin(k), 11, 6, s.seed + k, a / (1.6 + 0.2 * k));
};
export const STARFALL_SIGNS: Readonly<Record<string, SignShow>> = { omen, doom, cataclysm };
