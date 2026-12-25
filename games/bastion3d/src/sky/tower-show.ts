// What gathers on a tower before it speaks, and what hangs about it after: current on the rods, light pulled into the
// mouth, steam off a hot barrel. Read from the tower's own clock, so it always peaks at the shot.

import { FORGE_SIZE } from '../data/sky-units.ts';
import { TOWER, type TowerId } from '../data/sky-war.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { groundY } from '../world/heights.ts';
import type { Tempest } from './storm.ts';
import { AMBER, BLUE } from './tones.ts';
import type { Tower } from './tower.ts';
import { eased } from './tower-gear.ts';
import { crawl, PALE, VOLT, voltArc } from './volt.ts';

const STEAM: Tint = [0.44, 0.46, 0.48];
/** 0..1 towards the shot at `at`, 0 after it. */
const rise = (w: Tower, from: number, at: number): number =>
  w.shown < from || w.shown >= at ? 0 : eased((w.shown - from) / (at - from));

/** Motes of light drawn in on (x, y, z) from `r` metres, faster and denser with `k`. */
export function drawIn(s: Tempest, at: readonly number[], r: number, k: number, seed: number, tint = BLUE): void {
  if (k <= 0) return;
  const n = Math.round(8 + 26 * k);
  for (let i = 0; i < n; i++) {
    const u = (s.time * (1.1 + 1.5 * k) + dice(seed + i, 31)) % 1;
    const far = r * (1 - u) ** 1.5;
    const [a, b] = [dice(seed + i, 32) * 6.283 + u * 1.8, (dice(seed + i, 33) - 0.35) * 1.9];
    const [x, y, z] = [
      at[0] + Math.cos(a) * Math.cos(b) * far,
      at[1] + Math.sin(b) * far,
      at[2] + Math.sin(a) * Math.cos(b) * far,
    ];
    s.glow(
      x,
      Math.max(groundY(x, z) + 0.1, y),
      z,
      0.22 + 0.34 * u,
      tint,
      1.1 * k * Math.sin(Math.PI * Math.min(1, u + 0.12)),
    );
  }
}
function steam(s: Tempest, at: readonly number[], a: number, seed: number, n = 5): void {
  if (a < 0 || a > 1.8) return;
  for (let i = 0; i < n; i++) {
    const b = a - i * 0.12;
    if (b > 0) s.dust(at[0], at[1] + 0.2 + b * 1.5, at[2], 0.5 + b * 1.5, seed + i, 0.25 + b * 0.55, STEAM);
  }
}
const SHOW: Partial<Record<TowerId, (s: Tempest, w: Tower) => void>> = {
  T02: (s, w) => steam(s, w.mouth(), w.shown - TOWER.T02.fire[1], 3),
  T03(s, w) {
    const [at] = TOWER.T03.fire;
    const k = rise(w, 0.1, at);
    const m = w.mouth();
    if (k) {
      drawIn(s, m, 3.4, k, 40);
      s.glow(m[0], m[1], m[2], 1 + 2.6 * k, BLUE, 1.2 * k);
      crawl(m[0], m[1], m[2], 0.5 + 0.2 * k, s.time, 9, Math.round(7 * k), k);
    }
    for (const u of [0.2, 0.55]) steam(s, w.spot([1.4 + u * 2.6, 2.95, 0]), w.shown - at - 0.12, 5 + u * 10, 4);
  },
  T04(s, w) {
    const [at] = TOWER.T04.fire;
    const k = rise(w, 0, at);
    const o = w.mouth();
    crawl(o[0], o[1] + k * 0.42, o[2], 0.75 + 0.35 * k, s.time, 4, 2 + Math.round(9 * k), 0.35 + 0.65 * k);
    s.glow(o[0], o[1] + k * 0.42, o[2], 2 + 3 * k, BLUE, 0.3 + 1.1 * k);
    // arcs climb the four horns to the ball
    for (let i = 0; i < 4 && k > 0.1; i++) {
      const a = i * 1.571 + 0.785 + w.yaw;
      const low = (2.6 + 1.6 * ((s.time * 2.2 + i * 0.27) % 1)) * FORGE_SIZE;
      const r = 1.15 * FORGE_SIZE;
      const p = [w.x + Math.cos(a) * r, w.y + low, w.z + Math.sin(a) * r] as const;
      voltArc(p, [o[0], o[1] + k * 0.3, o[2]], s.time, i * 9, 0.5, k * 0.9);
    }
  },
  T05(s, w) {
    for (const [i, at] of TOWER.T05.fire.entries()) {
      const k = rise(w, at - 0.34, at);
      const m = w.mouth(i);
      crawl(m[0], m[1], m[2], 0.55 + 0.25 * k, s.time, i * 11, 1 + Math.round(8 * k), 0.3 + 0.7 * k);
      if (k) s.glow(m[0], m[1], m[2], 1.2 + 2 * k, BLUE, 1.2 * k);
      // the crown hands the charge round between its three balls
      if (k) voltArc(w.mouth((i + 2) % 3), m, s.time, i * 5, 0.55, k * 0.8);
    }
  },
  T06(s, w) {
    const [at] = TOWER.T06.fire;
    const m = w.mouth();
    for (const [i, x] of [1.06, 2.32, 3.2].entries()) {
      // ring after ring takes up the charge, from the breech to the mouth
      const k = rise(w, i * 0.42, i * 0.42 + 0.7);
      const on = w.shown >= i * 0.42 + 0.7 && w.shown < at ? 1 : k;
      if (!on) continue;
      const p = w.spot([x, 3.45 - x * 0.09, 0]);
      const r = [1.05, 0.95, 0.6][i];
      for (let j = 0; j < 4; j++) {
        const a = j * 1.571 + w.spin * 6.283 * (1 + i * 0.6);
        const rim = w.spot([x, 3.45 - x * 0.09 + Math.sin(a) * r, Math.cos(a) * r]);
        voltArc(rim, w.spot([x + 0.5, 3.4 - x * 0.09, 0]), s.time, i * 13 + j, 0.45, on * 0.9, PALE);
      }
      s.glow(p[0], p[1], p[2], 2.4 * r, BLUE, 0.8 * on);
    }
    const k = rise(w, 0.7, at);
    drawIn(s, m, 4, k, 60);
    s.glow(m[0], m[1], m[2], 1 + 3.4 * k, BLUE, 1.5 * k);
    steam(s, w.spot([1.8, 4.4, 0]), w.shown - at - 0.2, 8, 6);
  },
  T09(s, w) {
    const [at] = TOWER.T09.fire;
    const k = rise(w, 1.2, at);
    if (!k) return;
    // the motor lights before it is let go
    const tail = w.spot([-1.4, 1.95, 0], 0);
    s.jet(tail[0], tail[1] + 0.6, tail[2], 0, -1, 0, 1.6 * k, 1.1, AMBER, 3);
    s.glow(tail[0], tail[1], tail[2], 3.5 * k, AMBER, 1.1 * k);
    for (let i = 0; i < 9; i++) {
      const u = (s.time * 1.2 + i / 9) % 1;
      const a = i * 2.4;
      const r = 0.8 + u * 3.2;
      s.dust(
        tail[0] + Math.cos(a) * r,
        tail[1] - 0.2 + u * 0.5,
        tail[2] + Math.sin(a) * r,
        0.8 + u * 1.5,
        i,
        0.15 + u * 0.8,
        STEAM,
      );
    }
  },
  T10(s, w) {
    const [at] = TOWER.T10.fire;
    const m = w.mouth();
    const k = rise(w, 0.5, at);
    if (!k) {
      steam(s, w.spot([4, 6.6, 0]), w.shown - at - 1.4, 12, 8);
      steam(s, w.spot([5.4, 6.3, 0]), w.shown - at - 1.6, 32, 8);
      return;
    }
    // first the wings feed the breech, then the bore lights, then everything runs to the lens
    const wings = rise(w, 0.7, 1.7);
    const feed = w.shown >= 1.7 ? 1 : wings;
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const tip = w.spot([-0.2, 7 + i * 0.8, side * (3.2 + i * 0.75)], 0);
        voltArc(
          tip,
          w.spot([0.6, 5.7, side * 0.9], 0),
          s.time,
          i * 7 + side,
          0.75,
          feed * (0.5 + 0.5 * dice(Math.floor(s.time * 9) + i, 35)),
        );
      }
    const bore = rise(w, 1.6, 2.5);
    const lit = w.shown >= 2.5 ? 1 : bore;
    for (let i = 0; i < 5 && lit; i++) {
      const u = (s.time * 1.9 + i / 5) % 1;
      const p = w.spot([2.6 + u * 3.6, 5.44, 0]);
      s.glow(p[0], p[1], p[2], 2.9, VOLT, 0.55 * lit * Math.sin(u * Math.PI));
      crawl(p[0], p[1], p[2], 1.15, s.time, i * 3, 4, lit * 0.8);
    }
    drawIn(s, m, 5 + 4 * k, k, 80);
    drawIn(s, m, 4 + 3 * k, k * 0.8, 180, AMBER);
    const swell = k ** 2;
    s.glow(m[0], m[1], m[2], 1.5 + 7 * swell, BLUE, 1.5 * swell);
    s.glow(m[0], m[1], m[2], 0.6 + 2.4 * swell, [1.4, 1.7, 2], 1.4 * swell);
    crawl(m[0], m[1], m[2], 0.6 + 0.9 * swell, s.time, 71, Math.round(14 * k), k, PALE);
  },
};
export function drawTower(s: Tempest, w: Tower): void {
  if (w.supply !== 'off') SHOW[w.id]?.(s, w);
  if (w.supply !== 'over') return;
  // overload spills over the housing
  crawl(w.x, w.y + 1.5, w.z, 1.6, s.time, 90 + w.x, 5, 0.7, PALE);
}
