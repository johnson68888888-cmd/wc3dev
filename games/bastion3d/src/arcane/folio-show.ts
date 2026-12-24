// The goddess's book in the empress's moves: pages thrown open behind the disc, pages that shut over the well, loose
// leaves that hang in the held breath and are cut, and great leaves standing round the black sun.
import { BLACK_SUN, DARKWELL, MOMENT, SUNDISC } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { SHEET } from './grand/leaves.ts';
import type { Loom } from './loom.ts';
import { castAhead, easedTo, flash, type SignShow, span } from './spells.ts';

type S = Parameters<SignShow>[1];
const WHOLE = Math.PI * 2;
/** Slowly off and hard at the end, 0..1. */
const slam = (a: number, from: number, to: number): number => span(a, from, to) ** 2.2;

/** Pair after pair of pages is thrown open along the line; on its way home the disc tears them out. */
export function discPages(l: Loom, s: S, a: number): void {
  const pairs = 3;
  const long = s.size / pairs;
  for (let k = 0; k < pairs; k++) {
    const out = (k / pairs) * SUNDISC.turn;
    const home = SUNDISC.home - ((k + 1) / pairs) * (SUNDISC.home - SUNDISC.turn);
    if (a < out) return;
    const open = slam(a, out, out + 0.16);
    const torn = easedTo(a, home, home + 0.4);
    const [x, z] = castAhead(s, (k + 0.5) * long, 0);
    for (const side of [1, -1] as const)
      l.grand.leaves.put({
        x,
        z,
        yaw: s.yaw,
        side,
        turn: 1.55 * (1 - open) + 1.25 * torn,
        bend: 0.9 * (1 - open) - 1.1 * torn,
        wide: SUNDISC.reap + 1,
        long: long * 0.97,
        sheet: SHEET.winter,
        heat: 0.15 + 0.9 * flash(a - out - 0.12, 0.3) + 0.8 * flash(a - home, 0.25),
        gone: easedTo(a, home + 0.04, home + 0.5),
        lift: 0.04,
      });
  }
}
/** Six pages rise at the rim and shut over whoever was dragged in, just as it falls in; then they burst. */
export function wellPages(l: Loom, s: S, a: number, burst: boolean): void {
  const n = DARKWELL.cards;
  const shut = burst ? 1 : slam(a, 0.2, 0.55);
  const gone = burst ? easedTo(a, 0, 0.42) : 1 - easedTo(a, 0.08, 0.26);
  if (gone >= 1) return;
  const rim = DARKWELL.blast;
  for (let k = 0; k < n; k++) {
    const turn = s.yaw + (k / n) * WHOLE;
    l.grand.leaves.put({
      x: s.x + Math.sin(turn) * rim,
      z: s.z + Math.cos(turn) * rim,
      yaw: turn + Math.PI / 2,
      side: 1,
      turn: 0.5 + (Math.PI - 0.62) * shut - (burst ? 1.1 * easedTo(a, 0, 0.4) : 0),
      bend: 1.2 * Math.sin(Math.PI * shut) + (burst ? 0.8 * easedTo(a, 0, 0.3) : 0),
      wide: rim * 0.9,
      long: rim * 0.98,
      sheet: SHEET.chapter,
      heat: 0.4,
      gone,
      lift: 0.05 * (k % 3),
    });
  }
}
/** Where the loose leaf `k` hangs in the crowd, and how it is turned. */
function hung(s: S, k: number): { r: number; turn: number; high: number; tip: number } {
  const [d1, d2] = [dice(k, 1201), dice(k, 1202)];
  return { r: s.size * Math.sqrt((k + 0.5) / 110) * 1.02, turn: k * 2.4, high: 0.8 + 5.2 * d1, tip: d2 * WHOLE };
}
/** She goes to pieces as leaves; they blow through the crowd and stand still in the air. */
export function heldLeaves(l: Loom, s: S, a: number, left: number): void {
  if (a > MOMENT.snap) return;
  for (let k = 0; k < 110; k++) {
    const p = hung(s, k);
    const u = 1 - (1 - span(a, 0.02 + 0.1 * dice(k, 1203), 0.4)) ** 3;
    if (u <= 0) continue;
    const [f, r] = [Math.cos(p.turn) * p.r, Math.sin(p.turn) * p.r];
    const [x, z] = castAhead(s, -s.size * 1.1 * (1 - u) + f * u, r * u);
    // hardly anything moves once they hang
    const sway = 0.06 * Math.sin(a * 2 + k);
    const y = groundY(x, z) + 2.4 + (p.high - 2.4) * u + sway;
    l.pages.put(
      [x, y, z],
      p.tip + (1 - u) * 8,
      p.tip * 0.7 + (1 - u) * 5,
      sway,
      0.95 * left,
      0.5 + flash(a - 0.4, 0.3),
    );
  }
}
/** Cut through and flung out: each leaf in two halves that flutter down. */
export function cutLeaves(l: Loom, s: S, a: number): void {
  if (a > 1.7) return;
  for (let k = 0; k < 220; k++) {
    const half = k % 2 ? 1 : -1;
    const i = k >> 1;
    const p = hung(s, i);
    const fling = (1 - Math.exp(-3.4 * a)) * (1.6 + 3.2 * dice(k, 1204));
    const way = p.turn + half * 0.5;
    const [x, z] = castAhead(
      s,
      Math.cos(p.turn) * p.r + Math.cos(way) * fling,
      Math.sin(p.turn) * p.r + Math.sin(way) * fling,
    );
    const y = Math.max(0.12, p.high + 1.6 * fling * dice(k, 1205) - 2.6 * a * a);
    const size = 0.95 * (1 - easedTo(a, 0.9, 1.7));
    const spin = a * (3 + 5 * dice(k, 1206)) * half;
    l.pages.put(
      [x, groundY(x, z) + y, z],
      p.tip + spin,
      p.tip * 0.7 + spin,
      half,
      [size * 0.5, size, size],
      2 * flash(a, 0.6),
    );
  }
}
/** Where the great leaves stand round the shadow: none across a lane. */
const STANDS = [0, 1.08, 1.57, 2.06, Math.PI, -2.06, -1.57, -1.08];
/** Great leaves of script rise round the shadow and bend towards the sun; what lands blows them over and they burn. */
export function sunLeaves(l: Loom, s: S, a: number, left: number): void {
  const { snap, land, r } = BLACK_SUN;
  if (a > land + 1.2) return;
  const blown = 1 - (1 - span(a, land, land + 0.22)) ** 2;
  for (const [k, at] of STANDS.entries()) {
    const wait = 0.35 + 0.07 * k;
    const up = easedTo(a, wait, wait + 0.5) * left;
    if (up <= 0) continue;
    const turn = s.yaw + at;
    const tense = easedTo(a, 0.9, snap);
    // a breath in the paper, held with everything else
    const breath = 0.05 * Math.sin(Math.min(a, snap) * 3 + k);
    l.grand.leaves.put({
      x: s.x + Math.sin(turn) * r * 0.86,
      z: s.z + Math.cos(turn) * r * 0.86,
      yaw: turn + Math.PI / 2,
      side: 1,
      turn: (1.35 * up + breath) * (1 - blown) + 0.02,
      bend: (0.35 + 0.75 * tense) * (1 - blown) - 0.5 * Math.sin(Math.PI * blown),
      wide: 7.5,
      long: 5.9,
      sheet: SHEET.chapter,
      heat: 0.15 + 0.35 * tense + 0.8 * flash(a - land, 0.4),
      gone: Math.max(1 - easedTo(a, wait, wait + 0.4), 1 - left, easedTo(a, land + 0.3, land + 1.1)),
      lift: 0.05,
    });
  }
}
/** The ring of leaves is blown out over the field, alight, and comes down slowly. */
export function sunAsh(l: Loom, s: S, a: number): void {
  if (a > 2.8) return;
  for (let k = 0; k < 130; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 1211), dice(k + s.seed, 1212), dice(k + s.seed, 1213)];
    const way = d1 * WHOLE;
    const out = 3 + (1 - Math.exp(-2.6 * a)) * (5 + 13 * d2) + Math.sin(a * 3 + k) * 0.4;
    const [x, z] = [s.x + Math.cos(way) * out, s.z + Math.sin(way) * out];
    const y = 1 + (1 - Math.exp(-4 * a)) * (3 + 8 * d3) - 2.1 * a * (0.6 + 0.6 * d2);
    const spin = a * (2 + 4 * d2) + k;
    const size = 1.1 * easedTo(a, 0, 0.06) * (1 - easedTo(a, 1.7 + 0.5 * d1, 2.3 + 0.5 * d1));
    l.pages.put([x, groundY(x, z) + Math.max(0.1, y), z], spin, spin * 0.8, d3 * 3, size, 0.3 + 2 * flash(a, 1.1));
  }
}
