// How what the court throws looks: lances, pearls, spears, lightning, the healing rope and the mines.
import { TIDE } from '../data/tide.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import type { Cast } from './court.ts';
import { glide, sat } from './lane.ts';
import { ARC, BALM, RED, SPUME, type Spray } from './spray.ts';
import { SHAPE } from './wet-ground.ts';

/** Between two steps a missile is `lag` seconds short of where the rules have it. */
function flying(c: Cast, lag: number): [number, number, number] {
  if (c.end >= 0) return [c.x, groundY(c.x, c.z) + c.y, c.z];
  return [c.x - c.vx * lag, groundY(c.x, c.z) + c.y - c.vy * lag, c.z - c.vz * lag];
}
export function lance(s: Spray, c: Cast, t: number, lag: number): void {
  if (c.end >= 0) return;
  const [x, y, z] = flying(c, lag);
  const [ux, uy, uz] = [c.vx / 34, c.vy / 34, c.vz / 34];
  const long = Math.min(3.4, t * 34);
  // a hard head, a body that thins, and three threads winding round it
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const back = u * long;
    s.melt.gob(x - ux * back, y - uy * back, z - uz * back, c.vx, c.vy, c.vz, 0.85 * (1 - u * 0.78), 0.95 - u * 0.5);
  }
  for (let i = 0; i < 12; i++) {
    const back = (i / 12) * long * 1.2;
    const turn = i * 1.35 + t * 42;
    const r = 0.18 + back * 0.09;
    const side = Math.cos(turn) * r;
    s.drop(
      x - ux * back - uz * side,
      y - uy * back + Math.sin(turn) * r,
      z - uz * back + ux * side,
      c.vx,
      c.vy,
      c.vz,
      0.16,
      0.9,
    );
  }
  s.halo(x, y, z, 2.8, 0.5);
  s.mist(x - ux * long, y, z - uz * long, 1.3, c.serial, 0.35);
  s.wet(x, z, 0, 0.6, 0.25, 0.15);
}
export function pearl(s: Spray, c: Cast, t: number, lag: number): void {
  if (c.end >= 0) return;
  const [x, y, z] = flying(c, lag);
  s.melt.gob(x, y, z, c.vx * 0.2, 0, c.vz * 0.2, 0.42, 0.9);
  for (let i = 0; i < 2; i++) {
    const turn = t * 11 + i * Math.PI;
    s.melt.gob(x + Math.cos(turn) * 0.36, y + Math.sin(turn) * 0.3, z + Math.sin(turn) * 0.2, 0, 1, 0, 0.13, 0.6);
  }
  for (let i = 1; i < 6; i++) {
    const back = i * 0.02;
    s.drop(
      x - c.vx * back,
      y + Math.sin(t * 14 + i) * 0.08,
      z - c.vz * back,
      c.vx,
      0,
      c.vz,
      0.16 - i * 0.02,
      1 - i * 0.16,
    );
  }
  s.halo(x, y, z, 1.5, 0.42, SPUME);
}
/** The wake a spear drags; its own model is drawn by the view. */
export function wake(s: Spray, c: Cast, t: number, lag: number): void {
  const heavy = c.kind === 'pierce';
  const v = heavy ? TIDE.pierce.speed : TIDE.spear.speed;
  const [x, y, z] = flying(c, lag);
  if (c.end >= 0) return;
  const long = Math.min(heavy ? 4.6 : 2, t * v);
  const n = heavy ? 26 : 8;
  for (let i = 0; i < n; i++) {
    const back = 1.1 + (i / n) * long;
    if (back > t * v) break;
    const u = i / n;
    const turn = back * 2.3 + t * 30 + (i % 2) * Math.PI;
    const r = heavy ? 0.12 + u * 0.55 : 0.05 + u * 0.16;
    const [px, py, pz] = [
      x - (c.vx / v) * back - (c.vz / v) * Math.cos(turn) * r,
      y + Math.sin(turn) * r,
      z - (c.vz / v) * back + (c.vx / v) * Math.cos(turn) * r,
    ];
    if (heavy) s.melt.gob(px, py, pz, c.vx * 0.5, 0, c.vz * 0.5, 0.34 * (1 - u * 0.7), 0.85 - u * 0.5);
    else s.drop(px, py, pz, c.vx, c.vy, c.vz, 0.15, 1 - u);
  }
  if (!heavy) return;
  s.wet(x, z, 0, 0.9, 0.7, 0.55);
  s.halo(x + (c.vx / v) * 1.1, y, z + (c.vz / v) * 1.1, 1.2, 0.5);
  s.mist(x - c.vx * 0.06, y, z - c.vz * 0.06, 1.3, c.serial, 0.4);
}

/** Points of a jagged line from one place to another, `jag` metres off at most. */
function jagged(from: readonly number[], to: readonly number[], jag: number, seed: number): number[][] {
  const n = 14;
  return Array.from({ length: n + 1 }, (_, j) => {
    const u = j / n;
    const off = Math.sin(u * Math.PI) ** 0.5 * jag;
    const at = [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * u + (dice(seed + j, i + 1) - 0.5) * 2 * off);
    at[1] += Math.sin(u * Math.PI) * 0.4;
    return at;
  });
}
const BOLT = [0.95, 0.25, 0.3] as const;
const STRAY = [0.6, 0.03, 0.08] as const;
/** One leap: a thick thread that jumps about, two thin ones round it, and forks that end in the air. */
function leap(s: Spray, from: readonly number[], to: readonly number[], k: number, seed: number): void {
  const q = seed + Math.floor(s.time.value * 26) * 17;
  const main = jagged(from, to, 0.42, q);
  s.thread(main, 0.05 + 0.17 * k, BOLT, 0.25 + k, 0.6);
  for (const line of [1, 2]) s.thread(jagged(from, to, 0.85, q + line * 40), 0.03 + 0.05 * k, STRAY, k, 0.6);
  for (let j = 2; j < main.length - 1; j += 3) {
    const [x, y, z] = main[j];
    const reach = 0.7 + dice(q + j, 7) * 1.3;
    const end = [
      x + (dice(q + j, 8) - 0.5) * 2 * reach,
      y + (dice(q + j, 9) - 0.6) * reach,
      z + (dice(q + j, 6) - 0.5) * 2 * reach,
    ];
    s.thread(jagged(main[j], end, 0.18, q + j * 9), 0.07 * k, STRAY, k, 0);
    s.halo(x, y, z, 1.5, k * 0.5, RED);
  }
}
/** Lightning in salt water: each leap flashes, hangs for a moment as a wet thread and lights what it struck. */
export function bolt(s: Spray, c: Cast, t: number): void {
  const p = c.path;
  for (let i = 4; i < p.length; i += 4) {
    const k = Math.exp(-Math.max(0, t - p[i + 3]) * 8);
    if (k < 0.04) continue;
    const from = [p[i - 4], p[i - 3] + groundY(p[i - 4], p[i - 2]), p[i - 2]];
    const to = [p[i], p[i + 1] + groundY(p[i], p[i + 2]), p[i + 2]];
    leap(s, from, to, k, c.serial * 31 + i);
    s.halo(to[0], to[1], to[2], 2.6, k * 1.3, ARC);
    s.scatter(to[0], to[1], to[2], t - p[i + 3], 9, 4, 3, 0.13, c.serial + i);
  }
}

/** A rope of water that arrives leap by leap: it is drawn only as far as it has come. */
export function mending(s: Spray, c: Cast, t: number): void {
  const p = c.path;
  const { hop } = TIDE.mend;
  const last = p.length / 4 - 1;
  const [hx, hy, hz] = [p[last * 4], p[last * 4 + 1], p[last * 4 + 2]];
  for (let i = 4; i < p.length; i += 4) {
    const at = p[i + 3];
    const age = t - at;
    if (age > 0.9) continue;
    const gone = sat(age / 0.75);
    const lift = 0.8 + Math.hypot(p[i] - p[i - 4], p[i + 2] - p[i - 2]) * 0.12;
    const n = 30;
    const core: number[][] = [];
    for (let j = Math.floor(gone * n); j <= n; j++) {
      const u = j / n;
      const x = p[i - 4] + (p[i] - p[i - 4]) * u;
      const z = p[i - 2] + (p[i + 2] - p[i - 2]) * u;
      const y = groundY(x, z) + p[i - 3] + (p[i + 1] - p[i - 3]) * u + Math.sin(u * Math.PI) * lift;
      const w = Math.sin(j * 0.9 + t * 9) * 0.11;
      core.push([x + w, y + w, z - w]);
      s.melt.gob(
        x + w,
        y + w,
        z - w,
        (p[i] - p[i - 4]) * 3,
        0,
        (p[i + 2] - p[i - 2]) * 3,
        0.2 * (0.55 + 0.45 * Math.sin(u * Math.PI)),
        0.72,
      );
      if (j % 4 === 0) s.halo(x, y, z, 1.1, 0.24 * (1 - gone), BALM);
    }
    if (core.length > 1) s.thread(core, 0.1, BALM, 0.8 * (1 - gone), 1);
  }
  if (c.end >= 0) return;
  // the head on its way to a patient it has not met: it circles where it last was
  const turn = ((t % hop) / hop) * 6.3;
  s.melt.gob(hx + Math.cos(turn) * 0.5, groundY(hx, hz) + hy + 0.4, hz + Math.sin(turn) * 0.5, 0, 1, 0, 0.3, 0.9);
}

export function mine(s: Spray, c: Cast, t: number): void {
  const y = groundY(c.x, c.z);
  const M = TIDE.mines;
  if (c.end >= 0) {
    const a = t - c.end;
    s.burst(c.x, y + 0.3, c.z, a, 2.5, c.serial);
    s.halo(c.x, y + 1.6, c.z, 3.4, 0.9 * Math.exp(-a * 11), RED);
    s.ring(c.x, c.z, a - M.after, M.r * 0.2, M.r * 0.8, 0.8, 0.16, c.serial);
    return;
  }
  const fly = sat(t / M.fly);
  const [ox, oy, oz] = c.path;
  const e = glide(fly);
  const x = ox + (c.x - ox) * e;
  const z = oz + (c.z - oz) * e;
  const h = groundY(x, z) + (fly < 1 ? oy + (0.55 - oy) * e + Math.sin(fly * Math.PI) * 1.6 : 0.55);
  // it swells with each beat and is pressed smaller and smaller before it bursts
  const left = sat((c.size - t) / (c.size - M.fly));
  const throb = Math.max(0, Math.sin((1 - left) ** 1.6 * 26)) ** 3;
  const press = fly < 1 ? 1 : 0.62 + 0.38 * left;
  s.melt.gob(x, h, z, 0, 0.4, 0, (0.72 + throb * 0.12) * press, 0.98);
  for (let i = 0; i < 7; i++) {
    const turn = i * 0.9 + t * (1.4 + (1 - left) * 7);
    const r = (0.42 + left * 0.5) * press;
    s.melt.gob(x + Math.cos(turn) * r, h + Math.sin(turn * 1.7) * 0.25, z + Math.sin(turn) * r, 0, 1, 0, 0.11, 0.55);
  }
  s.halo(x, h + 0.25, z, 1.3 + throb * 0.5, 0.35 + throb * 0.9, RED);
  if (fly >= 1) s.ground.zone(SHAPE.disc, c.x, c.z, 0, M.r, 0, 1 - left, 0.55, 1);
}
