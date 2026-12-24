// The fourth card: nailed into the ground, the seal is cut round it, two hoops of stars turn over it, everything stands
// still for a breath, and the lion comes out of the hole.
import { ART, POUNCE, STARSEAL } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { rends, rubble } from './debris.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  cutShort,
  dustWave,
  easedTo,
  facing,
  flash,
  ground,
  HUES,
  jar,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

type S = Parameters<SignShow>[1];
const LAP3 = Math.PI * 2;
/** Height of the called beast. */
const TALL = 5;
/** Tossed up, it turns over and over and hangs until the staff comes down on it. */
const tossed: SignShow = (l, s, a) => {
  if (a > 0.42) return;
  const top = [s.x, s.y + 5.4, s.z];
  const u = 1 - (1 - span(a, 0, 0.26)) ** 2;
  const drop = span(a, 0.34, 0.42) ** 2;
  const p = partWay(partWay(s.path, top, u), [s.x, s.y + 1, s.z], drop);
  const front = facing(s.yaw, s.x, s.z);
  l.grand.deck.put(p, front + (1 - u) * 16, 0, 0, 0.8 + 1.4 * u, [ART.beast, 0.5 + u, 0, s.seed]);
  if (drop > 0) streamer((k) => [p[0], p[1] + 4 * (1 - k), p[2]], 5, 0.7, HUES.pale, drop);
};
/** Stone round the seal comes up out of the ground and hangs, all of it at once, until it opens. */
function lifted(l: Loom, s: S, a: number, r: number, gone: number): void {
  for (let k = 0; k < 34; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 841), dice(k + s.seed, 842), dice(k + s.seed, 843)];
    const turn = d1 * LAP3 + a * 0.25;
    const out = r * (0.35 + 0.75 * d2);
    const up = easedTo(a, 0.2 + 0.4 * d3, 0.75 + 0.2 * d3) * (0.5 + 2.6 * d3);
    if (up <= 0.02 || gone >= 1) continue;
    const [x, z] = [s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out];
    const w = (0.16 + 0.34 * d2 * d1) * (1 - gone);
    l.storm.fire.rock.push(x, groundY(x, z) + up, z, w, w * 0.7, w * 0.9, turn + a, a * d2, k, 0.05);
  }
}
/** The two hoops, crosswise, each about its own axis; `still` when they lock. */
function sphere(l: Loom, s: S, a: number, r: number, on: number, flat: number): void {
  if (on <= 0) return;
  const lock = easedTo(a, 0.7, 0.8);
  const spin = 5 * Math.min(a, 0.76) + 0.3 * Math.max(0, a - 0.76);
  const mid = [s.x, s.y + r * 0.62 * flat + 0.25, s.z];
  for (let k = 0; k < 3; k++) {
    const tilt = flat * (0.95 + 0.25 * k) * (k === 1 ? -1 : 1);
    const turn = spin * (k === 1 ? -1.1 : 0.9 - 0.3 * k) + k * 2;
    l.grand.hoops.put(mid, turn, tilt, 0, r * (0.86 - k * 0.13), [
      on * (0.75 + 1.4 * lock * flash(a - 0.76, 0.35) + 0.25 * lock),
      1.03 * easedTo(a, 0.3 + 0.07 * k, 0.6 + 0.07 * k),
      k * 5,
    ]);
  }
}
const seal: SignShow = (l, s, a) => {
  const cut = cutShort(s.path[3]);
  const stay = cut < 0 ? 1 : 1 - span(cut, 0, 0.3);
  const left = (1 - easedTo(a, 3.3, 4.6)) * stay;
  if (left <= 0) return;
  const r = s.size;
  const carved = easedTo(a, 0, 0.56);
  const { bursts } = STARSEAL;
  const drawn = easedTo(a, 0.7, bursts);
  const light = a < bursts ? 0.3 + 0.35 * carved + 0.7 * drawn : 0.3 + 1.3 * flash(a - bursts, 0.6);
  const open = a < bursts ? 0 : r * 0.5 * easedTo(a, bursts, bursts + 0.12) * (1 - easedTo(a, 2.2, 3.1));
  l.grand.carving.show(s, r, carved, light * left, open, left, l.time);
  if (a < 0.2) jar(a, 0.06, 0.2);
  if (a < bursts + 0.4) lifted(l, s, a, r, a < bursts ? 0 : 1);
  sphere(l, s, a, r, easedTo(a, 0.3, 0.45) * (1 - span(a, bursts, bursts + 0.1)) * stay, easedTo(a, 0.4, 0.72));
  if (a >= bursts) return;
  // where the strokes are being cut, stone sprays
  for (let k = 0; k < 7; k++) {
    const u = a * 1.8 - k * 0.03;
    if (u <= 0 || u >= 1) continue;
    const turn = s.yaw + k * ((3 * LAP3) / 7) + u * 2.6;
    const p = ground(s.x + Math.sin(turn) * r * 0.8, s.z + Math.cos(turn) * r * 0.8, 0.15);
    starburst(l, p, 5, 6, 0.32, HUES.pale, (a * 6 + k * 0.3) % 0.4, s.seed + k + Math.floor(a * 15), 0.4, 14);
  }
  // the card stands where it was nailed, its foot in the ground, and is drawn down into it
  const down = easedTo(a, 0.72, bursts);
  l.grand.deck.put([s.x, s.y + 0.95 - 1.7 * down, s.z], facing(s.yaw, s.x, s.z), 0, 0, 2.2, [
    ART.beast,
    0.4 + 1.5 * flash(a, 0.3) + 1.6 * down,
    0,
    s.seed,
  ]);
  for (let k = 0; k < 26; k++) {
    const v = (drawn * 1.4 + dice(k + s.seed, 846)) % 1;
    const turn = dice(k + s.seed, 847) * LAP3 + v * 2;
    const out = r * 1.3 * (1 - v);
    l.glint(
      ground(s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out, 0.2 + 1.4 * v),
      0.6,
      HUES.arcane,
      drawn * 1.5,
    );
  }
};
const unseal: SignShow = (l, s, a) => {
  if (a > 2) return;
  jar(a, 0.1, 0.35);
  const { x, y, z, size } = s;
  l.storm.glow(x, y + 1.4, z, 9, HUES.arcane, 1.1 * flash(a, 0.28));
  // slabs of the seal itself are thrown outwards
  for (let k = 0; k < 16; k++) {
    const [d1, d2] = [dice(k + s.seed, 851), dice(k + s.seed, 852)];
    const turn = (k / 16) * LAP3 + d1 * 0.3;
    const [v, up] = [4 + 7 * d2, 6 + 6 * d1];
    const t = Math.min(a, up / 10);
    const out = size * 0.4 + v * t;
    const [px, pz] = [x + Math.cos(turn) * out, z + Math.sin(turn) * out];
    const w = (0.7 + 0.8 * d2) * (1 - easedTo(a, 1.5, 2));
    l.storm.fire.rock.push(
      px,
      groundY(px, pz) + Math.max(0.1, up * t - 10 * t * t),
      pz,
      w,
      w * 0.4,
      w,
      turn,
      t * 6,
      k,
      0.1,
    );
  }
  rubble(l, s, 34, 12, 0.5, a, 0.1);
  rends(l, s, 9, size * 1.7, HUES.gloom, a, 1.9);
  starburst(l, [x, y + 0.6, z], 70, 18, 0.7, HUES.pale, a, s.seed, 1, 12);
  dustWave(l, x, z, size * 1.6, 18, a, s.seed, 1.2);
};
const pounce: SignShow = (l, s, a) => {
  const cut = cutShort(s.path[3]);
  const gone = Math.max(span(a, 1.95, 2.55), cut < 0 ? 0 : span(cut, 0, 0.4));
  if (gone >= 1) return;
  const lands = POUNCE.hits?.[0] ?? 0.6;
  const from = [s.x, s.y - 2.6, s.z];
  const [tx, , tz] = s.path;
  // it lands with its forepaws on them, its own middle a little short
  const [mx, mz] = [tx - Math.sin(s.yaw) * 1.6, tz - Math.cos(s.yaw) * 1.6];
  const u = easedTo(a, 0.06, lands);
  const p = partWay(from, [mx, groundY(mx, mz), mz], u);
  p[1] = from[1] + (groundY(mx, mz) - from[1]) * Math.min(1, u * 2.4) + Math.sin(Math.PI * u) * 2.1;
  const { called } = l.grand;
  called.show('Pounce', a, p, s.yaw, TALL, Math.max(gone, 0.55 * (1 - span(a, 0, 0.16))));
  if (a < lands + 0.2)
    for (const paw of ['PawR', 'PawL', 'PadR', 'PadL']) {
      const q = called.at(paw);
      l.glint(q, 1.5, HUES.arcane, 1.2);
      const back = [Math.sin(s.yaw) * 2.6, 0.7, Math.cos(s.yaw) * 2.6];
      streamer(
        (k) => [q[0] - back[0] * (1 - k), q[1] - back[1] * (1 - k), q[2] - back[2] * (1 - k)],
        6,
        0.32,
        HUES.arcane,
        0.8 * span(a, 0.1, 0.25),
      );
    }
  roarOf(l, called.at('Jaw'), s.yaw, a - 1.86, 5, s.seed);
  if (gone > 0) homeward(l, p, [s.x, s.y + 1, s.z], a - 1.95, s.seed, TALL);
};
/** Rings of torn air from its throat. */
export function roarOf(l: Loom, p: readonly number[], yaw: number, a: number, far: number, seed: number): void {
  if (a < 0 || a > 0.55) return;
  for (let k = 0; k < 4; k++) {
    const u = (a - k * 0.07) / 0.3;
    if (u <= 0 || u >= 1) continue;
    const [x, z] = castAhead({ x: p[0], z: p[2], yaw }, 0.4 + far * u, 0);
    l.grand.hoops.put([x, p[1], z], yaw, Math.PI / 2, 0, far * (0.12 + 0.34 * u), [(1 - u) ** 2, 1.1, seed + k, 1]);
  }
}
/** Starlight that was the beast goes back to where it came from. */
export function homeward(
  l: Loom,
  from: readonly number[],
  to: readonly number[],
  a: number,
  seed: number,
  tall: number,
): void {
  for (let k = 0; k < 70; k++) {
    const [d1, d2, d3] = [dice(k + seed, 861), dice(k + seed, 862), dice(k + seed, 863)];
    const u = (a - 0.25 * d1) / (0.5 + 0.3 * d2);
    if (u <= 0 || u >= 1) continue;
    const start = [from[0] + (d1 - 0.5) * tall, from[1] + d2 * tall, from[2] + (d3 - 0.5) * tall];
    const p = partWay(start, to, u * u);
    l.glint(
      [p[0], p[1] + Math.sin(Math.PI * u) * 1.5, p[2]],
      0.5 + 0.5 * d3,
      k % 3 ? HUES.arcane : HUES.star,
      1.6 * Math.min(1, 6 * (1 - u)),
    );
  }
}
const pounced: SignShow = (l, s, a) => {
  if (a > 2) return;
  jar(a, 0.09, 0.35);
  rubble(l, s, 40, 11, 0.55, a, 0);
  rends(l, s, 9, s.size * 1.35, HUES.gloom, a, 2);
  dustWave(l, s.x, s.z, s.size * 1.5, 20, a, s.seed, 1.1);
  starburst(l, [s.x, s.y + 0.5, s.z], 34, 13, 0.6, HUES.pale, a, s.seed, 0.7, 10);
};
/** Four furrows across the ground, all of one paw. */
const ripped: SignShow = (l, s, a) => {
  if (a > 1.8) return;
  jar(a, 0.05, 0.2);
  const way = s.path[0] ? -1 : 1;
  claws(l, s, a, way, s.size, 0.55);
};
/** The marks of one paw swept from `way` across the front, `r` metres out. */
export function claws(l: Loom, s: S, a: number, way: number, r: number, wide: number): void {
  for (let j = 0; j < 4; j++) furrow(l, s, a, way, r * (0.55 + 0.15 * j), wide, j);
  for (let k = 0; k < 5; k++) {
    const [x, z] = castAhead({ ...s, yaw: s.yaw + (k / 4 - 0.5) * 2 }, r * 0.8, 0);
    rubble(l, { ...s, x, z, seed: s.seed + k * 3 }, 5, 5 + r * 0.45, 0.25 + 0.03 * r, a - k * 0.015, 0);
    l.storm.dust(x, s.y + 0.6 + a, z, 1.5 + r * 0.14, s.seed + k, a / 0.9, [0.4, 0.36, 0.42]);
  }
}
/** One claw of it: the furrow, and the light that drew it. */
function furrow(l: Loom, s: S, a: number, way: number, far: number, wide: number, j: number): void {
  const n = 6;
  const at = (k: number): [number, number] =>
    castAhead({ ...s, yaw: s.yaw + way * (1.15 - (2.3 * k) / n) * -1 }, far, 0);
  for (let k = 0; k < n; k++)
    if (a > k * 0.016)
      l.crack(at(k), at(k + 1), wide * (j % 3 ? 1.9 : 1.3), HUES.gloom, 1 - easedTo(a, 0.5, 1.7), s.seed + j * 7 + k);
  if (a < 0.4) {
    const u = span(a, 0, 0.12);
    streamer(
      (v) => {
        const [x, z] = castAhead({ ...s, yaw: s.yaw + way * (1.2 - 2.4 * u * v) * -1 }, far, 0);
        return [x, s.y + wide * (1 + 2.4 * (1 - u * v)), z];
      },
      16,
      wide,
      j % 2 ? HUES.pale : HUES.arcane,
      1 - span(a, 0.1, 0.4),
    );
  }
}
export const BEAST_SIGNS: Readonly<Record<string, SignShow>> = { tossed, seal, unseal, pounce, pounced, ripped };
