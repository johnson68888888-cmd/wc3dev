// What the goddess writes: a stroke whose ink is a blade, a page of the field turned over onto them with winter on its
// other side, and one with mountains that stand up out of the paper.
import { LEAF, PAGE, PEAKS } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { voltArc } from '../sky/volt.ts';
import { groundY } from '../world/heights.ts';
import { peakTop } from './acts-goddess.ts';
import { rubble } from './debris.ts';
import { CUTWISE } from './grand/cuts.ts';
import type { Leaf } from './grand/leaves.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  cutShort,
  easedTo,
  flash,
  ground,
  HUES,
  iceburst,
  jar,
  leaning,
  type SignShow,
  span,
  starburst,
  streamer,
  VIOLET_BOLT,
} from './spells.ts';

type S = Parameters<SignShow>[1];
const HALF_TURN = Math.PI;
/** How far a page still has to turn at `u` 0..1 of its way: thrown up, a breath over their heads, slammed. */
function turnAt(u: number): { turn: number; bend: number } {
  if (u >= 1) return { turn: 0, bend: 0 };
  const up = easedTo(u, 0, 0.55);
  const hang = span(u, 0.5, 0.78);
  const fall = span(u, 0.72, 1) ** 2;
  return {
    turn: HALF_TURN * (1 - 0.52 * up - 0.06 * hang - 0.42 * fall),
    bend: 1.15 * Math.sin(Math.PI * Math.min(1, u / 0.6)) + 0.9 * Math.sin(Math.PI * fall),
  };
}
/** Its hinge: the near side of the page's own ground. */
function hinge(s: S, side: 1 | -1): { x: number; z: number; yaw: number; side: 1 | -1 } {
  const [x, z] = castAhead(s, 0, (-side * PAGE.wide) / 2);
  return { x, z, yaw: s.yaw, side };
}
const leaf: SignShow = (l, s, a) => {
  const kind = s.size;
  const lasts = kind ? LEAF.Thunder : LEAF.Winter;
  const side = kind ? -1 : 1;
  const cut = cutShort(s.path[0]);
  const gone = Math.max(
    1 - easedTo(a, 0, 0.09),
    span(a, lasts + PAGE.stands - 0.8, lasts + PAGE.stands),
    cut < 0 ? 0 : span(cut, 0, 0.4),
  );
  if (gone >= 1 && a > 0.1) return;
  const { turn, bend } = turnAt(a / lasts);
  const own: Leaf = {
    ...hinge(s, side),
    turn,
    bend,
    wide: PAGE.wide,
    long: PAGE.long,
    sheet: kind,
    heat: 0.12 + 0.8 * flash(a - lasts, 0.7) + (a < lasts ? 0.55 : 0),
    gone,
    lift: 0,
  };
  l.grand.leaves.put(own);
  if (a < lasts) torn(l, s, a, turn, side);
};
/** Earth that hung on the page rains off its outer edge as it goes over. */
function torn(l: Loom, s: S, a: number, turn: number, side: number): void {
  for (let k = 0; k < 40; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 901), dice(k + s.seed, 902), dice(k + s.seed, 903)];
    const left = d3 * 0.22;
    if (a < left) continue;
    const t = a - left;
    const out = -side * (PAGE.wide / 2) + side * Math.cos(turn) * PAGE.wide * (0.6 + 0.4 * d1);
    const [x, z] = castAhead(s, (d2 - 0.5) * PAGE.long, out);
    const y = groundY(x, z) + Math.max(0.05, Math.sin(turn) * PAGE.wide * (0.6 + 0.4 * d1) - 9 * t * t);
    const w = 0.18 + 0.4 * d1 * d2;
    l.storm.fire.rock.push(x, y, z, w, w * 0.7, w, d1 * 9 + a * 4, a * 5, k, 0);
  }
  // the crease it turns about
  const at = (u: number): number[] => ground(...castAhead(s, (u - 0.5) * PAGE.long, (-side * PAGE.wide) / 2), 0.15);
  streamer(at, 10, 0.22, HUES.ink, 1.2 * easedTo(a, 0, 0.08), true);
}
/** Ice through the paper, thickest along its edges. */
function winter(l: Loom, s: S, a: number): void {
  const done = PAGE.stands - 0.8;
  for (let k = 0; k < 54; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 911), dice(k + s.seed, 912), dice(k + s.seed, 913)];
    const rim = k % 3 > 0;
    const f = (d1 - 0.5) * PAGE.long * 0.94;
    const r = rim ? (k % 2 ? 1 : -1) * PAGE.wide * (0.36 + 0.12 * d2) : (d2 - 0.5) * PAGE.wide * 0.7;
    const wait = 0.02 + 0.1 * d3;
    const up = easedTo(a, wait, wait + 0.09) * (1 - easedTo(a, done + 0.3 * d3, done + 0.3 + 0.3 * d3));
    if (up <= 0) continue;
    const [x, z] = castAhead(s, f, r);
    const lean = r * 0.05;
    const tall = (rim ? 2.5 : 1.4) * (0.5 + 0.8 * d2) * up;
    l.ice.put(
      k % 4 ? 'spire' : 'crag',
      ground(x, z, -0.1),
      [-Math.cos(s.yaw) * lean, 1, Math.sin(s.yaw) * lean],
      d1 * 9,
      tall,
      0.7 + 0.6 * d3,
      0.3 + 2 * flash(a - wait, 0.4),
      0,
    );
  }
  for (let k = 0; k < 6; k++) {
    const [x, z] = castAhead(s, (dice(k + s.seed, 914) - 0.5) * PAGE.long, (dice(k + s.seed, 915) - 0.5) * PAGE.wide);
    l.rime(x, z, 3, easedTo(a, 0, 0.2), easedTo(a, done - 0.4, done + 0.8), s.seed + k);
    l.storm.dust(x, groundY(x, z) + 0.7, z, 3.6, s.seed + k, ((a * 0.45 + k / 6) % 1) * 0.98, [0.4, 0.5, 0.6]);
  }
  iceburst(l, [s.x, s.y + 0.4, s.z], 46, 14, 0.6, a, s.seed, 1.5);
}
/** Mountains fold up out of the paper, past upright and back. */
function peaks(l: Loom, s: S, a: number): void {
  const done = PAGE.stands - 0.8;
  for (const [k, [, , tall]] of PEAKS.entries()) {
    const wait = 0.02 + k * 0.022;
    const u = span(a, wait, wait + 0.2);
    const up = u + Math.sin(Math.PI * u) * 0.28;
    const left = 1 - easedTo(a, done + 0.08 * k, done + 0.35 + 0.08 * k);
    if (u <= 0 || left <= 0) continue;
    const top = peakTop(s, k);
    const lean = (1 - up) * 1.4;
    const way = [Math.sin(s.yaw) * -lean, Math.max(0.05, up), Math.cos(s.yaw) * -lean];
    const heat =
      0.3 + 1.6 * flash(a - wait, 0.5) + 0.7 * easedTo(a, 0.18, PAGE.volleys[0]) * (1 - easedTo(a, 0.95, 1.4));
    const foot = ground(top[0], top[2], -0.2);
    l.ice.put('crag', foot, way, k * 2.3, tall * left, tall * 0.5, heat, 1);
    l.ice.put('spire', foot, way, k * 1.7, tall * 0.8 * left, tall * 0.42, heat, 1);
    for (let j = 0; j < 3; j++) {
      const turn = k + j * 2.1;
      const by = ground(top[0] + Math.cos(turn) * tall * 0.2, top[2] + Math.sin(turn) * tall * 0.2, -0.15);
      l.ice.put(
        j % 2 ? 'crag' : 'spire',
        by,
        [way[0] + Math.cos(turn) * 0.25, way[1], way[2] + Math.sin(turn) * 0.25],
        turn,
        tall * 0.45 * left,
        tall * 0.3,
        heat * 0.7,
        1,
      );
    }
  }
}
const slapped: SignShow = (l, s, a) => {
  if (a > PAGE.stands + 0.4) return;
  jar(a, 0.12, 0.35);
  if (s.size) peaks(l, s, a);
  else winter(l, s, a);
  if (a < 1.2) gust(l, s, a);
};
/** The air it shut in goes out along its four edges. */
function gust(l: Loom, s: S, a: number): void {
  for (let k = 0; k < 30; k++) {
    const v = dice(k + s.seed, 921) - 0.5;
    const out = (k % 2 ? 0.5 : -0.5) * (1 + 0.35 * (1 - Math.exp(-4 * a)));
    const [f, r] = k % 4 < 2 ? [v, out] : [out, v];
    const [x, z] = castAhead(s, f * PAGE.long, r * PAGE.wide);
    l.storm.dust(
      x,
      groundY(x, z) + 0.4 + a,
      z,
      2.2,
      s.seed + k,
      a / 1.2,
      s.size ? [0.33, 0.33, 0.42] : [0.46, 0.54, 0.62],
    );
    if (k % 3 === 0) rubble(l, { ...s, x, z, seed: s.seed + k }, 2, 6, 0.35, a, 0);
  }
  starburst(l, [s.x, s.y + 0.5, s.z], 50, 20, 0.6, s.size ? HUES.thunder : HUES.frost, a, s.seed, 0.8, 10);
}
const peakbolts: SignShow = (l, s, a) => {
  if (a > 0.5) return;
  jar(a, 0.05, 0.16);
  const n = Math.floor(s.path.length / 6);
  for (let k = 0; k < n; k++) {
    const p = s.path.slice(k * 6, k * 6 + 6);
    const from: [number, number, number] = [p[0], p[1], p[2]];
    const to: [number, number, number] = [p[3], p[4], p[5]];
    voltArc(from, to, l.time, s.seed + k * 13, 1.7, 1 - a / 0.34, VIOLET_BOLT);
    l.glint(to, 4 * (1 - a), HUES.pale, 1.5 * flash(a, 0.3));
    l.glint(from, 3.4, HUES.thunder, 1.4 * flash(a, 0.4));
    starburst(l, to, 10, 9, 0.45, HUES.thunder, a, s.seed + k, 0.45, 9);
    // and from peak to peak
    const next = peakTop(s, (k * 2 + s.size + 2) % PEAKS.length);
    if (a < 0.2) voltArc(from, next, l.time, s.seed + k * 7, 0.9, 1 - a / 0.22, VIOLET_BOLT);
  }
};
/** Ink from one finger: it is a blade before it has dried. */
const stroke: SignShow = (l, s, a) => {
  if (a > 1.5) return;
  const u = span(a, 0, 0.3);
  const far = s.size * u;
  const on = easedTo(a, 0, 0.05) * (1 - easedTo(a, 0.28, 0.46));
  const tip = s.path[0] ?? 1;
  jar(a, 0.03, 0.15);
  for (let k = 0; k < 2; k++) {
    const [x, z] = castAhead(s, Math.max(0, far - k * 2.4) + 0.6, 0);
    l.grand.cuts.put(
      [x, groundY(x, z) + 1.9 - k * 0.1, z],
      s.yaw,
      0,
      leaning(s.yaw, x, z, 0.36 + tip * 0.1),
      4.6 * (0.62 + 0.38 * Math.min(1, u * 3)) * (1 - 0.08 * k),
      [CUTWISE.ink, on * (1 - 0.6 * k), s.seed + k, a],
    );
  }
  // where the brush went: wet ink on the ground, and what splashed off it
  const n = 8;
  for (let k = 0; k < n; k++) {
    const f = ((k + 0.5) / n) * s.size;
    const since = a - (f / s.size) * 0.3;
    if (since < 0) break;
    const [x, z] = castAhead(s, f, Math.sin(k * 1.9 + s.seed) * 0.5);
    const [x2, z2] = castAhead(s, f + s.size / n, Math.sin((k + 1) * 1.9 + s.seed) * 0.5);
    l.crack([x, z], [x2, z2], 1.5, HUES.rift, 1 - easedTo(since, 0.4, 1.2), s.seed + k);
    for (const side of [-1, 1]) {
      const p = castAhead(s, f, side * (1.4 + 2.4 * dice(k, 931)));
      starburst(l, ground(...p, 0.5), 4, 6, 0.4, HUES.ink, since, s.seed + k * 2 + side, 0.6, 9);
    }
    l.storm.dust(x, groundY(x, z) + 0.6 + since, z, 1.9, s.seed + k, since / 0.8, [0.16, 0.2, 0.36]);
  }
};
export const PAGE_SIGNS: Readonly<Record<string, SignShow>> = { leaf, slapped, peakbolts, stroke };
