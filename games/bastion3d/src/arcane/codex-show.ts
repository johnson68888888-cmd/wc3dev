// The last chapter: a book as wide as the field opens under them, its castle folds up round them, she looks at it for a
// breath, and shuts it.
import { GRIMOIRE } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { rends, rubble } from './debris.ts';
import { SHEET } from './grand/leaves.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  cutShort,
  dustWave,
  easedTo,
  flash,
  ground,
  HUES,
  iceburst,
  jar,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

type S = Parameters<SignShow>[1];
const UPRIGHT = Math.PI / 2;
const { opens, stands, shuts, shut } = GRIMOIRE;
/** Seconds after it has shut at which it goes to pieces. */
const HOLD = 0.16;
/** The angle of either half off the ground. */
function halves(a: number): { turn: number; bend: number } {
  if (a < opens) {
    const u = span(a, opens - 0.26, opens);
    return { turn: UPRIGHT * (1 - u * u * u), bend: 0.9 * Math.sin(Math.PI * u) };
  }
  const u = span(a, shuts, shut);
  return { turn: UPRIGHT * u ** 2.6, bend: -0.55 * Math.sin(Math.PI * u) };
}
function book(l: Loom, s: S, a: number, gone: number): void {
  const { turn, bend } = halves(a);
  // the page trembles before it goes
  const eager = 0.05 * easedTo(a, shuts - 0.3, shuts) * (1 - span(a, shuts, shuts + 0.1));
  const heat =
    0.1 + 0.9 * flash(a - opens, 0.6) + 0.5 * flash(a - stands, 0.6) + 1.2 * easedTo(a, shut - 0.12, shut + HOLD);
  for (const side of [1, -1] as const) {
    const own = { x: s.x, z: s.z, yaw: s.yaw, side, bend, gone };
    const { wide, long } = GRIMOIRE;
    l.grand.leaves.put({
      ...own,
      turn,
      wide: wide + 0.7,
      long: long + 1.2,
      sheet: SHEET.binding,
      heat: 0.12 + 0.5 * flash(a - shut, 0.3),
      lift: -0.28 * Math.sin(turn),
    });
    l.grand.leaves.put({
      ...own,
      turn: Math.min(UPRIGHT, turn + eager),
      wide,
      long,
      sheet: SHEET.chapter,
      heat,
      lift: 0.17 * Math.cos(turn),
    });
  }
  if (a < opens - 0.02 || a > opens + 0.5) return;
  // a few loose leaves are late
  for (let k = 0; k < 2; k++) {
    const u = span(a, opens - 0.02, opens + 0.32 + k * 0.14);
    if (u < 1)
      l.grand.leaves.put({
        x: s.x,
        z: s.z,
        yaw: s.yaw,
        side: k ? 1 : -1,
        turn: UPRIGHT * (1 - u * u) * (0.9 - 0.2 * k),
        bend: 1.3 * (1 - u),
        wide: GRIMOIRE.wide * 0.96,
        long: GRIMOIRE.long * 0.97,
        sheet: SHEET.chapter,
        heat: 0.3,
        gone: Math.max(gone, u * 0.9),
        lift: 0.3,
      });
  }
}
const codex: SignShow = (l, s, a) => {
  const cut = cutShort(s.path[0]);
  const stop = cut < 0 ? 0 : span(cut, 0, 0.5);
  const gone = Math.max(1 - span(a, opens - 0.3, opens - 0.14), span(a, shut + HOLD, shut + HOLD + 0.42), stop);
  if (a > shut + 1 || a < opens - 0.32 || gone >= 1) return;
  book(l, s, a, gone);
  const { turn } = halves(a);
  const up = span(a, opens + 0.12, stands);
  if (stop <= 0 && a < shut + 0.02)
    l.grand.castle.show(
      s,
      11.5,
      up,
      a > stands ? turn : 0,
      0.25 + 1.6 * flash(a - stands, 0.7) + 1.4 * easedTo(a, shuts, shut),
    );
  if (a > stands && a < shuts) quiet(l, s, a);
  if (a > shuts && a < shut) breath(l, s, a, turn);
};
/** Air driven out of it from the open edge. */
function breath(l: Loom, s: S, a: number, turn: number): void {
  for (let k = 0; k < 18; k++) {
    const [x, z] = castAhead(
      s,
      (dice(k + s.seed, 941) - 0.5) * GRIMOIRE.long,
      (k % 2 ? 1 : -1) * GRIMOIRE.wide * Math.cos(turn) * 0.9,
    );
    l.storm.dust(
      x,
      groundY(x, z) + Math.sin(turn) * 5 * dice(k, 942),
      z,
      2.4,
      s.seed + k,
      span(a, shuts, shut) * 0.8,
      [0.5, 0.57, 0.66],
    );
  }
}
/** Snow falls over the towers while nothing else happens. */
function quiet(l: Loom, s: S, a: number): void {
  const on = easedTo(a, stands, stands + 0.2) * (1 - easedTo(a, shuts - 0.1, shuts));
  for (let k = 0; k < 90; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 943), dice(k + s.seed, 944), dice(k + s.seed, 945)];
    const v = (a * (0.25 + 0.2 * d3) + d1) % 1;
    const [x, z] = castAhead(
      s,
      (d2 - 0.5) * GRIMOIRE.long,
      (d3 - 0.5) * 2 * GRIMOIRE.wide * 0.9 + Math.sin(a * 2 + k) * 0.4,
    );
    l.glint([x, groundY(x, z) + 11 * (1 - v), z], 0.3 + 0.25 * d1, HUES.pale, on * 1.2 * Math.sin(Math.PI * v));
  }
}
const opened: SignShow = (l, s, a) => {
  if (a > 1.2) return;
  jar(a, 0.12, 0.35);
  for (let k = 0; k < 36; k++) {
    const v = dice(k + s.seed, 951) - 0.5;
    const out = 1.04 + 0.3 * (1 - Math.exp(-4 * a));
    const flat = k % 3 === 0;
    const [x, z] = castAhead(
      s,
      flat ? (k % 2 ? 0.5 : -0.5) * GRIMOIRE.long * out : v * GRIMOIRE.long,
      flat ? v * 2 * GRIMOIRE.wide : (k % 2 ? 1 : -1) * GRIMOIRE.wide * out,
    );
    l.storm.dust(x, groundY(x, z) + 0.5 + a, z, 2.8, s.seed + k, a / 1.2, [0.4, 0.42, 0.5]);
    if (k % 3 === 1) rubble(l, { ...s, x, z, seed: s.seed + k }, 2, 7, 0.45, a, 0);
  }
};
const risen: SignShow = (l, s, a) => {
  if (a > 1.6) return;
  jar(a, 0.1, 0.3);
  iceburst(l, [s.x, s.y + 1, s.z], 60, 13, 0.7, a, s.seed, 1.5);
  starburst(l, [s.x, s.y + 6, s.z], 70, 14, 0.7, HUES.frost, a, s.seed, 1, 5);
};
const scraps: SignShow = (l, s, a) => {
  if (a > 3) return;
  jar(a, 0.18, 0.5);
  // one white line where the halves have met
  const at = (u: number): number[] => ground(...castAhead(s, (u - 0.5) * GRIMOIRE.long * 1.1, 0), 5.6);
  streamer(at, 8, 5.4, HUES.frost, 0.9 * flash(a, 0.16), true);
  const t = a - HOLD;
  dustWave(l, s.x, s.z, 15, 26, a, s.seed, 1.4);
  rends(l, s, 9, 11, HUES.rift, a, 2.4);
  if (t < 0) return;
  jar(t, 0.12, 0.4);
  iceburst(l, [s.x, s.y + 4, s.z], 130, 22, 1.1, t, s.seed, 2.2);
  starburst(l, [s.x, s.y + 5, s.z], 90, 24, 0.8, HUES.frost, t, s.seed, 1.2, 8);
  for (let k = 0; k < 190; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 961), dice(k + s.seed, 962), dice(k + s.seed, 963)];
    const side = k % 2 ? 1 : -1;
    const out = side * (0.4 + (1 - Math.exp(-2.4 * t)) * (3 + 11 * d1));
    const [x, z] = castAhead(s, (d2 - 0.5) * GRIMOIRE.long + (d3 - 0.5) * 5 * t, out);
    const y = groundY(x, z) + Math.max(0.1, 10 * d3 + 5 * (1 - Math.exp(-2 * t)) * d1 - 2.4 * t * t * (0.5 + d2));
    l.pages.put(
      [x, y, z],
      d1 * 9 + t * 3,
      t * (2 + 5 * d2),
      t * (1 + 4 * d3),
      (0.7 + 1.1 * d1) * (1 - easedTo(t, 1.8, 2.8)),
      1.8 * (1 - t / 3),
    );
  }
};
export const CODEX_SIGNS: Readonly<Record<string, SignShow>> = { codex, opened, risen, shut: scraps };
