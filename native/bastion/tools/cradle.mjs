// A thing that hovers before its bearer never enters them. For each baked pose this finds the place nearest the hands
// where it touches neither cloth, nor breast, nor fingers, and leads it from pose to pose without a jump. The place is
// baked as one more point of the body (`book`), which show/arcane/worn/gear.rs follows.
import * as T from 'three';

/** Who bears what: half its width, thickness and length (m), how far it leans to the onlooker, and how it is placed.
 * Keep `lean` and `lift` like `scroll` in src/deeds/show/arcane/worn/gear.rs. */
export const BORNE = {
  'visitor-arc-U06': { half: [0.134, 0.05, 0.182], lean: 0.8, lift: 0.1, top: 1.4, room: 0.035 },
};
const STEP = 0.025;
/** Steps to try ahead and up, and how many of them it may move between two poses. */
const AHEAD = Array.from({ length: 27 }, (_, i) => (i - 2) * STEP);
const UP = Array.from({ length: 15 }, (_, i) => (i - 6) * STEP);
const PACE = 2;
/** What a place inside the body costs, and what a step costs beside a place away from the hands. */
const BLOCKED = 10;
const HASTE = 4;
const value = (h) => T.DataUtils.fromHalfFloat(h);

/** The points of one baked pose near `c`. */
function around(g, vat, frame, c, reach) {
  const from = 4 * g.rows * g.width * frame;
  const out = [];
  for (let i = 0; i < g.n; i++) {
    const p = [0, 1, 2].map((k) => value(vat[from + 4 * i + k]) - c[k]);
    if (p.every((v) => Math.abs(v) < reach)) out.push(p);
  }
  return out;
}
/** How deep a point (from the middle of the thing) lies in it. Below 0 it is outside. */
function depth([x, y, z], { half, lean }) {
  const [s, c] = [Math.sin(lean), Math.cos(lean)];
  return Math.min(half[0] - Math.abs(z), half[1] - Math.abs(y * c + x * s), half[2] - Math.abs(x * c - y * s));
}
/** How deep the body reaches into the thing at `at` in one pose. */
export function entered(g, vat, frame, at, thing) {
  return Math.max(...around(g, vat, frame, at, 0.6).map((p) => depth(p, thing)), -1);
}
const between = ([a, b], { lift, top }) => {
  const c = a.map((v, k) => (v + b[k]) / 2);
  c[1] = Math.min(c[1] + lift, top);
  return c;
};
/** What every place costs in one pose. */
function prices(g, vat, frame, c, thing) {
  const wide = { ...thing, half: thing.half.map((v) => v + thing.room) };
  const near = around(g, vat, frame, c, 0.8).filter((p) => Math.abs(p[2]) < wide.half[0]);
  return AHEAD.flatMap((x) =>
    UP.map((y) => {
      const free = near.every((p) => depth([p[0] - x, p[1] - y, p[2]], wide) <= 0);
      return x * x + 1.4 * y * y + (free ? 0 : BLOCKED);
    }),
  );
}
/** The places it can come from within one pose, and what the way costs. */
const FROM = AHEAD.flatMap((_, x) =>
  UP.map((_, y) => {
    const out = [];
    for (let a = Math.max(0, x - PACE); a <= Math.min(AHEAD.length - 1, x + PACE); a++)
      for (let b = Math.max(0, y - PACE); b <= Math.min(UP.length - 1, y + PACE); b++)
        out.push([a * UP.length + b, HASTE * STEP * STEP * ((a - x) ** 2 + (b - y) ** 2)]);
    return out;
  }),
);
/** The cheapest way through all poses of one clip. */
function way(costs) {
  let sum = costs[0];
  const came = [];
  for (const cost of costs.slice(1)) {
    const from = FROM.map((near) => near.reduce((a, b) => (sum[b[0]] + b[1] < sum[a[0]] + a[1] ? b : a)));
    came.push(from.map(([q]) => q));
    sum = from.map(([q, far], i) => sum[q] + far + cost[i]);
  }
  const path = [sum.indexOf(Math.min(...sum))];
  for (const from of came.toReversed()) path.unshift(from[path[0]]);
  return path;
}
/** The place of the thing in every pose. `hands`: both palms, pose by pose. `clips`: how many poses each clip has. */
export function cradle(g, vat, hands, clips, thing) {
  const out = [];
  for (const n of clips) {
    const start = out.length;
    const middles = hands.slice(start, start + n).map((pair) => between(pair, thing));
    const path = way(middles.map((c, i) => prices(g, vat, start + i, c, thing)));
    for (const [i, q] of path.entries()) {
      const [x, y, z] = middles[i];
      out.push([x + AHEAD[Math.floor(q / UP.length)], y + UP[q % UP.length], z].map((v) => +v.toFixed(4)));
    }
  }
  return out;
}
