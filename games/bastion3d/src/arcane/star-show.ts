// The dead star. It is dark over their heads and nowhere else; she has it in her hand, pulls, and it comes: half of it
// goes into the ground, its crust lifts, there is a breath, and it breaks. Two lanes of plain sun fall past it.
import { DEAD_STAR, inLane } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  cutShort,
  dustWave,
  easedTo,
  facing,
  flash,
  HUES,
  jar,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

type S = Parameters<SignShow>[1];
const LAP5 = Math.PI * 2;
const { r: R, lane, half, size: SIZE, high, caught, falls, land, breaks } = DEAD_STAR;
/** Two short pulls on it before it gives. */
const TUGS = [1.72, 2.05];
/** Metres its middle is over the ground. */
function heightOf(a: number): number {
  let y = high + 12 * (1 - easedTo(a, 0.35, caught));
  for (const t of TUGS) y -= 1.1 * easedTo(a, t, t + 0.07);
  const u = span(a, falls, land);
  return y + (SIZE * 0.22 - y) * u * u;
}
const offLane = (s: S, x: number, z: number): boolean =>
  !inLane((x - s.x) * Math.cos(s.yaw) - (z - s.z) * Math.sin(s.yaw));
const deadstar: SignShow = (l, s, a) => {
  if (a > breaks + 1.9) return;
  const cut = cutShort(s.path[0]);
  const left = cut < 0 ? 1 : 1 - span(cut, 0, 0.5);
  if (left <= 0) return;
  const after = easedTo(a, breaks + 0.2, breaks + 1.4);
  const dark = easedTo(a, 0.15, 1) * left * (1 - after);
  l.eclipse.shade(s.x, s.z, R, dark, s.yaw, 1 - after, easedTo(a, 0.8, land) * (1 - after), a);
  beams(l, s, a, dark);
  sky(l, s, a, dark);
  const y = s.y + heightOf(a);
  const broken = Math.max(0, a - breaks);
  const swell =
    a > land ? 1 + 0.09 * easedTo(a, land + 0.2, breaks) + 0.012 * Math.sin(a * 70) * span(a, land + 0.25, breaks) : 1;
  const heat =
    0.5 + 0.35 * easedTo(a, caught, falls) + 1.5 * flash(a - land, 0.3) + 1.7 * easedTo(a, land + 0.15, breaks);
  const spin = Math.min(a, land);
  if (broken < 1.75)
    l.grand.star.show(
      [s.x, y, s.z],
      SIZE * swell * easedTo(a, 0.3, 0.9) * left,
      [0.3 + spin * 0.12, spin * 0.35, 0.2],
      heat,
      a,
      broken,
      24,
    );
  if (cut >= 0) return;
  for (const t of [caught, ...TUGS]) jar(a - t, 0.06, 0.2);
  if (a > 0.7 && a < land) pulled(l, s, a, y);
  if (a > 0.6 && a < land + 0.2) loose(l, s, a);
};
/** Sun through the clouds, along both lanes: sheets that stand one behind the other and lean the same way. */
function beams(l: Loom, s: S, a: number, on: number): void {
  if (on <= 0.02) return;
  for (const side of [-1, 1])
    for (let k = 0; k < 7; k++) {
      const f = (k / 6 - 0.5) * 1.72 * R;
      if (Math.hypot(f, lane) > R) continue;
      const [x, z] = castAhead(s, f, side * lane);
      // turned to the eye, so that no sheet is ever seen on its edge
      const eye = facing(s.yaw, x, z);
      l.grand.shafts.put(
        [x, groundY(x, z) - 0.3, z],
        eye,
        0,
        -0.16,
        [half * 3.4, 17, 1],
        [on * 0.085, 1, k * 3 + side, a],
      );
    }
}
/** Its own small piece of bad weather: soot that turns about it. */
function sky(l: Loom, s: S, a: number, on: number): void {
  for (let k = 0; k < 26; k++) {
    const [d1, d2] = [dice(k + s.seed, 991), dice(k + s.seed, 992)];
    const turn = d1 * LAP5 + a * (0.5 + 0.3 * d2);
    const out = SIZE * 1.3 + 7 * d2;
    const v = (a * 0.3 + d1) % 1;
    if (on > 0.3 && a < falls)
      l.storm.dust(
        s.x + Math.cos(turn) * out,
        s.y + high + 2.5 + 2.4 * (d2 - 0.5),
        s.z + Math.sin(turn) * out,
        6,
        s.seed + k,
        0.12 + 0.8 * v,
        [0.05, 0.035, 0.05],
      );
  }
}
/** What she pulls it by: dark lines from its crust to her fist, taut at every tug; then the air it tears. */
function pulled(l: Loom, s: S, a: number, y: number): void {
  const u = span(a, falls, land);
  if (u > 0) {
    for (let k = 0; k < 13; k++) {
      const turn = (k / 13) * LAP5;
      const long = 4 + 13 * u * (0.5 + 0.5 * dice(k, 993));
      const r = SIZE * (0.94 - 0.1 * dice(k, 994));
      streamer(
        (v) => [
          s.x + Math.cos(turn) * r * (0.7 + 0.3 * v),
          y + 0.5 + long * (1 - v),
          s.z + Math.sin(turn) * r * (0.7 + 0.3 * v),
        ],
        6,
        0.26,
        k % 4 ? HUES.blood : HUES.pale,
        0.5,
      );
    }
    return;
  }
  for (let k = 0; k < 24; k++) {
    // sparks of its seams rain on the dark ground
    const v = (a * (0.5 + 0.3 * dice(k, 995)) + dice(k + s.seed, 996)) % 1;
    const turn = dice(k + s.seed, 997) * LAP5;
    const r = SIZE * Math.sqrt(dice(k + s.seed, 998));
    l.glint(
      [s.x + Math.cos(turn) * r, s.y + (y - s.y - SIZE) * (1 - v * v), s.z + Math.sin(turn) * r],
      0.5,
      HUES.blood,
      1.3 * (1 - v),
    );
  }
}
/** The ground under it comes loose, but for the two lanes. */
function loose(l: Loom, s: S, a: number): void {
  const gone = span(a, falls + 0.08, land);
  for (let k = 0; k < 60; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 1001), dice(k + s.seed, 1002), dice(k + s.seed, 1003)];
    const [out, turn] = [R * 0.92 * Math.sqrt(d1), d2 * LAP5 + a * 0.08];
    const [x, z] = [s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out];
    if (!offLane(s, x, z)) continue;
    const up = easedTo(a, 0.6 + 0.7 * d3, 1.5 + 0.7 * d3) * (0.6 + 4.6 * d3) * (1 - gone);
    const w = 0.22 + 0.6 * d1 * d3;
    if (up > 0.03)
      l.storm.fire.rock.push(x, groundY(x, z) + up, z, w, w * 0.65, w * 0.9, turn + a * d3, a * d1, k, 0.05);
  }
}
/** Stone and dust thrown out of the pit, none of it into a lane. */
function thrown(l: Loom, s: S, a: number, n: number, fast: number, size: number, heat: number): void {
  if (a > 2.6) return;
  for (let k = 0; k < n; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 1011), dice(k + s.seed, 1012), dice(k + s.seed, 1013)];
    const turn = d1 * LAP5;
    const [v, up] = [fast * (0.3 + 0.7 * d2), fast * (0.5 + 0.6 * d3)];
    const t = Math.min(a, up / 10);
    const out = SIZE * 0.7 + v * t;
    const [x, z] = [s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out];
    if (!offLane(s, x, z)) continue;
    const w = size * (0.35 + 0.8 * d3 * d2) * (1 - easedTo(a, 2, 2.6));
    l.storm.fire.rock.push(
      x,
      groundY(x, z) + Math.max(0.05, up * t - 10 * t * t),
      z,
      w,
      w * 0.7,
      w * 0.9,
      turn + t * 4,
      t * 7,
      k,
      heat * (1 - a / 2.6),
    );
  }
}
/** Which way the cracks run, none along a lane. */
const RENTS = [-1.05, -0.35, 0.3, 1.02, Math.PI - 0.95, Math.PI - 0.3, Math.PI + 0.38, Math.PI + 1.1];
function rents(l: Loom, s: S, a: number, reach: number, lasts: number): void {
  const heat = 1 - easedTo(a, lasts * 0.4, lasts);
  for (const [k, way] of RENTS.entries())
    for (let i = 0; i < 4; i++) {
      if (a < i * 0.04) continue;
      const at = (j: number): [number, number] =>
        castAhead(
          { ...s, yaw: s.yaw + way },
          SIZE * 0.7 + (reach * j) / 4,
          (dice(k * 7 + j + s.seed, 1021) - 0.5) * 1.3,
        );
      l.crack(at(i), at(i + 1), 2.3 - i * 0.4, HUES.coal, heat, s.seed + k * 5 + i);
    }
}
const crushed: SignShow = (l, s, a) => {
  if (a > 2) return;
  jar(a, 0.17, 0.42);
  thrown(l, s, a, 80, 14, 1, 0.1);
  dustWave(l, s.x, s.z, R, 26, a, s.seed, 1.2);
  rents(l, s, a, R * 0.6, 2);
  l.storm.glow(s.x, s.y + 1.5, s.z, 9, HUES.pale, 0.8 * flash(a, 0.12));
};
const burst: SignShow = (l, s, a) => {
  if (a > 3.6) return;
  jar(a, 0.22, 0.6);
  l.storm.glow(s.x, s.y + 2, s.z, 8, HUES.blood, 0.7 * flash(a, 0.25));
  l.storm.glow(s.x, s.y + 2, s.z, 5, HUES.pale, 0.9 * flash(a, 0.1));
  thrown(l, s, a, 130, 22, 1.25, 0.9);
  rents(l, s, a, R * 0.92, 3.4);
  starburst(l, [s.x, s.y + 1.5, s.z], 110, 30, 0.7, HUES.blood, a, s.seed, 1.4, 12);
  dustWave(l, s.x, s.z, R * 1.3, 30, a, s.seed, 1.7);
  for (let k = 0; k < 24; k++) {
    // pillars of dark fire where the ground gave
    const turn = (k / 24) * LAP5 + dice(k, 1031) * 0.2;
    const out = SIZE * 0.8 + R * 0.55 * dice(k + s.seed, 1032);
    const [x, z] = [s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out];
    const u = (a - (out / R) * 0.12) / (0.5 + 0.4 * dice(k, 1033));
    if (u <= 0 || u >= 1 || !offLane(s, x, z)) continue;
    l.storm.fire.flame(x, groundY(x, z) - 0.45, z, 7 * Math.sin(Math.PI * u ** 0.4), 2.1, s.seed + k, 0.9);
  }
  if (a < 0.05) l.storm.fire.field.ring(s.x, s.z, 0, SIZE, 1, 0.8);
};
export const STAR_SIGNS: Readonly<Record<string, SignShow>> = { deadstar, crushed, burst };
