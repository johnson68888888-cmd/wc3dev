// The archmages of fire and of frost: walls that burn, wings of flame, ice that shuts.
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { WINGS } from './acts-elite.ts';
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
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

const TAU5 = Math.PI * 2;
type S = Parameters<SignShow>[1];
/** A wall of feathers of fire along `long` metres: every tongue leans the way it was drawn. */
export function firewallAt(
  l: Loom,
  x: number,
  z: number,
  yaw: number,
  long: number,
  high: number,
  seed: number,
  on: number,
  lean = 0,
): void {
  if (on <= 0.02) return;
  const n = Math.ceil(long / 0.72);
  const o = { x, z, yaw };
  for (let k = 0; k < n; k++) {
    const f = ((k + 0.5) / n - 0.5) * long;
    const off = (dice(k + seed, 511) - 0.5) * 0.7;
    const [px, pz] = castAhead(o, f, off);
    const edge = 1 - 0.45 * Math.abs((2 * f) / long) ** 3;
    const h = high * edge * (0.75 + 0.5 * dice(k + seed, 512)) * on;
    const way = lean
      ? l.storm.fire
          .at(0, 0)
          .set(-Math.cos(yaw) * lean, 1, Math.sin(yaw) * lean)
          .normalize()
      : undefined;
    l.storm.fire.flame(px, groundY(px, pz), pz, h, 1.35, seed + k, 0.95, way);
    if (k % 2) l.storm.fire.hearth(px, groundY(px, pz), pz, h * 0.6, 1.6, seed + k + 50, 0.9);
  }
  for (let k = 0; k < long; k++) {
    const u = (l.time * (0.5 + dice(k + seed, 513) * 0.5) + dice(k + seed, 514)) % 1;
    const [px, pz] = castAhead(o, (dice(k + seed, 515) - 0.5) * long, 0);
    l.storm.fire.spark(px + Math.sin(u * 7 + k) * 0.4, groundY(px, pz) + u * high * 1.5, pz, 0.12, on * (1 - u), 0.6);
  }
}
/** The sweep that draws it: the fire is where her staff has been. */
const firewall: SignShow = (l, s, a) => {
  if (a > 0.5) return;
  const u = span(a, 0, 0.22);
  streamer((k) => ground(...castAhead(s, (-0.5 + u * k) * s.size, 0), 0.9), 16, 0.9, HUES.fire, 1 - span(a, 0.2, 0.5));
  if (a < 0.06) for (let k = -5; k <= 5; k++) l.storm.fire.field.ring(...castAhead(s, k * 1.2, 0), 0, 1.1, 0.9, 0.3);
  jar(a, 0.025);
};
const firewind: SignShow = (l, s, a) => {
  if (a > 0.95) return;
  jar(a, 0.04);
  for (let row = 0; row < 3; row++) {
    const u = span(a, row * 0.07, 0.5 + row * 0.07);
    if (u <= 0 || u >= 1) continue;
    const far = 1.4 + (s.size - 1.4) * (1 - (1 - u) ** 2);
    const n = 5 + Math.ceil(far * 0.9);
    for (let k = 0; k < n; k++) {
      const turn = s.yaw + ((k + 0.5) / n - 0.5) * 1.1;
      const [x, z] = [s.x + Math.sin(turn) * far, s.z + Math.cos(turn) * far];
      const way = l.storm.fire.at(0, 0).set(Math.sin(turn), 0.55, Math.cos(turn)).normalize();
      l.storm.fire.flame(
        x,
        groundY(x, z) + 0.2,
        z,
        3.2 * Math.sin(Math.PI * u ** 0.6),
        1.7,
        s.seed + k + row * 20,
        1,
        way,
      );
      if (row === 0) l.storm.dust(x, groundY(x, z) + 0.6, z, 2.2, s.seed + k, u, [0.3, 0.2, 0.13]);
    }
  }
  starburst(l, ground(...castAhead(s, 3, 0), 1), 26, 12, 0.35, HUES.fire, a, s.seed, 0.8, 4);
};
/** Two wings of fire stand to each side, feather over feather, and wait. */
const wing = (l: Loom, s: S, side: number, off: number, on: number, a: number): void => {
  const [x, z] = castAhead(s, 0, off * side);
  firewallAt(l, x, z, s.yaw, WINGS.long, 3.6, s.seed + side * 40, on, -side * 0.5);
  for (let k = 0; k < 9; k++) {
    const f = ((k + 0.5) / 9 - 0.5) * WINGS.long;
    const root = ground(...castAhead(s, f * 0.75, off * side), 0.3);
    const tip = ground(...castAhead(s, f * 1.15, off * side * 1.25), 5.6 - Math.abs(f) * 0.35);
    const sway = Math.sin(a * 9 + k) * 0.25;
    streamer(
      (u) => {
        const p = partWay(root, tip, 1 - u);
        return [p[0] + sway * (1 - u), p[1], p[2]];
      },
      6,
      0.75,
      [1.8, 0.5, 0.06],
      on * 0.75,
    );
  }
};
const wings: SignShow = (l, s, a) => {
  if (a > 1.05) return;
  const cut = cutShort(s.path[0]);
  const on = easedTo(a, 0, 0.25) * (cut < 0 ? 1 : 1 - span(cut, 0, 0.3));
  // they open a little wider before they shut
  const wide = s.size * (1 + 0.12 * easedTo(a, 0.4, 0.85)) * (1 - 0.98 * easedTo(a, 0.86, 1.05));
  for (const side of [-1, 1]) wing(l, s, side, wide, on, a);
};
const fold: SignShow = (l, s, a) => {
  if (a > 1.6) return;
  jar(a, 0.12, 0.4);
  for (let k = 0; k < 9; k++) {
    const f = ((k + 0.5) / 9 - 0.5) * WINGS.long;
    const [x, z] = castAhead(s, f, 0);
    const y = groundY(x, z);
    const wait = Math.abs(f) * 0.025;
    const u = (a - wait) / 0.95;
    if (u <= 0 || u >= 1) continue;
    const h = 8.5 * Math.sin(Math.PI * u ** 0.42) * (1 - Math.abs(f) * 0.06);
    l.storm.fire.flame(x, y, z, h, 2.9, s.seed + k, 1);
    l.storm.fire.flame(x, y, z, h * 0.7, 2.2, s.seed + k + 30, 1);
    l.storm.fire.plume(x, y + 1, z, h * 1.1, 3, s.seed + k, Math.min(0.99, a / 1.6));
    starburst(l, [x, y + 1, z], 8, 13, 0.4, HUES.fire, a - wait, s.seed + k, 1, 9);
  }
  l.storm.glow(s.x, s.y + 2, s.z, 10, HUES.fire, 1.2 * flash(a, 0.35));
  l.storm.ring(s.x, s.y, s.z, s.size * 1.2, HUES.fire, s.seed, a / 0.5);
  if (a < 0.05) l.storm.fire.field.ring(s.x, s.z, 0, 3, 1, 0.7);
};
const emberburst: SignShow = (l, s, a) => {
  if (a > 0.9) return;
  l.storm.fire.flame(s.x, s.y, s.z, 3.4 * Math.sin(Math.PI * Math.min(1, a / 0.6) ** 0.5), 2.4, s.seed, 1);
  l.storm.glow(s.x, s.y + 0.8, s.z, 4, HUES.fire, 1.1 * flash(a, 0.25));
  l.storm.ring(s.x, s.y, s.z, s.size, HUES.fire, s.seed, a / 0.35);
  starburst(l, [s.x, s.y + 0.8, s.z], 20, 10, 0.4, HUES.fire, a, s.seed, 0.8, 9);
};
const tundra: SignShow = (l, s, a) => {
  if (a > 5) return;
  for (let k = 0; k < 13; k++) {
    const row = k < 3 ? 0 : k < 7 ? 1 : 2;
    const n = [3, 4, 6][row];
    const i = k - [0, 3, 7][row];
    const far = [2, 4.8, 7.8][row];
    const turn = s.yaw + ((i + 0.5) / n - 0.5) * 1.5;
    const [x, z] = [s.x + Math.sin(turn) * far, s.z + Math.cos(turn) * far];
    const wait = far * 0.035;
    l.rime(x, z, 1.7 + row * 0.35, easedTo(a, wait, wait + 0.2), easedTo(a, 3, 5), s.seed + k);
    const up = easedTo(a, wait, wait + 0.1) * (1 - easedTo(a, 1.6, 2));
    for (let j = 0; j < 3; j++) {
      const w = dice(k * 3 + j + s.seed, 521) * TAU5;
      const q = [Math.sin(turn) * 0.5 + Math.cos(w) * 0.3, 1, Math.cos(turn) * 0.5 + Math.sin(w) * 0.3];
      l.ice.put(
        'spire',
        ground(x + Math.cos(w) * 0.8, z + Math.sin(w) * 0.8, -0.1),
        q,
        w * 3,
        up * (0.9 + dice(k * 3 + j, 522)),
        0.5,
        0.4 + 1.5 * flash(a - wait, 0.4),
        0,
      );
    }
    l.storm.dust(x, groundY(x, z) + 0.4, z, 2.4, s.seed + k, (a - wait) / 1, [0.42, 0.52, 0.62]);
  }
};
const lance: SignShow = (l, s, a) => {
  if (a > 1.9) return;
  const up = easedTo(a, 0, 0.08) * (1 - easedTo(a, 1.1, 1.35));
  const h = 3.1 * s.size;
  l.ice.put('crag', [s.x, s.y - 0.2, s.z], [0.1, 1, 0.06], s.seed, h * up, 0.95 * s.size, 0.6 + 2 * flash(a, 0.4), 0);
  for (let k = 0; k < 4; k++) {
    const turn = (k / 4) * TAU5 + s.seed;
    l.ice.put(
      'spire',
      [s.x + Math.cos(turn) * 0.45, s.y - 0.1, s.z + Math.sin(turn) * 0.45],
      [Math.cos(turn) * 0.6, 1, Math.sin(turn) * 0.6],
      turn,
      h * 0.5 * up,
      0.55,
      0.6 + 1.5 * flash(a, 0.4),
      0,
    );
  }
  l.rime(s.x, s.z, 1.3 * s.size, easedTo(a, 0, 0.1), easedTo(a, 1.2, 1.9), s.seed);
  l.glint([s.x, s.y + h, s.z], 2.4, HUES.frost, 1.4 * flash(a, 0.3));
  if (a > 1.1) iceburst(l, [s.x, s.y + 1.2, s.z], 9, 5, 0.4, a - 1.1, s.seed, 0.8);
  iceburst(l, [s.x, s.y + 0.4, s.z], 6, 6, 0.35, a, s.seed + 5, 0.8);
};
/** Walls of ice come up ring inside ring, lean in and meet over them. */
const burial: SignShow = (l, s, a) => {
  const cut = cutShort(s.path[0]);
  if (a > 1.32 || cut > 0.4) return;
  const gone = cut < 0 ? 1 : 1 - span(cut, 0, 0.4);
  l.rime(s.x, s.z, s.size * 1.1, easedTo(a, 0, 0.3), 1 - gone, s.seed);
  for (let row = 0; row < 3; row++) {
    const n = 20 - row * 5;
    const wait = row * 0.2;
    const up = easedTo(a, wait, wait + 0.16) * gone;
    const shut = easedTo(a, wait + 0.18, wait + 0.6);
    for (let k = 0; k < n; k++) {
      const turn = ((k + row * 0.5) / n) * TAU5;
      const out = s.size * (0.98 - row * 0.24);
      const lean = -(0.15 + 0.62 * shut);
      const d = dice(k + row * 30 + s.seed, 531);
      const at = [s.x + Math.cos(turn) * out, s.y - 0.25, s.z + Math.sin(turn) * out];
      l.ice.put(
        k % 3 ? 'crag' : 'spire',
        at,
        [Math.cos(turn) * lean, 1, Math.sin(turn) * lean],
        d * 9,
        (4.4 + row * 0.9) * (0.8 + 0.4 * d) * up,
        1.25,
        0.35 + 1.6 * flash(a - wait, 0.4) + easedTo(a, 1, 1.3) * 1.5,
        0,
      );
    }
  }
  l.storm.glow(s.x, s.y + 2.4, s.z, 6, HUES.frost, 0.8 * easedTo(a, 0.7, 1.3) * gone);
  jar(a % 0.2, a < 0.6 ? 0.03 : 0);
};
const shatter: SignShow = (l, s, a) => {
  if (a > 3.4) return;
  jar(a, 0.12, 0.4);
  const { x, y, z, size } = s;
  l.rime(x, z, size * 1.2, 1, easedTo(a, 1.4, 3.4), s.seed);
  l.storm.glow(x, y + 2, z, 12, HUES.frost, 1.4 * flash(a, 0.3));
  l.storm.glow(x, y + 2, z, 6, HUES.pale, 1.5 * flash(a, 0.16));
  l.storm.ring(x, y, z, size * 1.25, HUES.frost, s.seed, a / 0.5);
  // from the middle outwards, one ring of the wall after the other
  for (let row = 0; row < 3; row++) {
    const wait = row * 0.07;
    for (let k = 0; k < 8; k++) {
      const turn = (k / 8) * TAU5 + row;
      const p = [x + Math.cos(turn) * (1.5 + row * 2), y + 2, z + Math.sin(turn) * (1.5 + row * 2)];
      iceburst(l, p, 7, 9 + row * 2, 0.85, a - wait, s.seed + k * 7 + row * 60, 2);
    }
  }
  starburst(l, [x, y + 2, z], 60, 18, 0.6, HUES.pale, a, s.seed, 1.1);
  for (let k = 0; k < 14; k++) {
    const turn = (k / 14) * TAU5;
    const out = size * (1 - Math.exp(-3.5 * a));
    l.storm.dust(
      x + Math.cos(turn) * out,
      y + 0.8 + a,
      z + Math.sin(turn) * out,
      3.2 + a * 2,
      s.seed + k,
      a / 1.7,
      [0.45, 0.55, 0.65],
    );
  }
};
export const ARCHMAGE_SIGNS: Readonly<Record<string, SignShow>> = {
  firewall,
  firewind,
  wings,
  fold,
  emberburst,
  tundra,
  lance,
  burial,
  shatter,
};
