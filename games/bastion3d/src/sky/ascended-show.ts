// Where the second form strikes: the four swords and their cross, the wound in the sky and how it is shut.
import { TEAR } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { way } from './aura-kit.ts';
import { out3, plate } from './blow-show.ts';
import { claws } from './dragon-show.ts';
import type { Tempest } from './storm.ts';
import { BLUE, fade, type Place3, type Show, STARLIGHT } from './tones.ts';
import { PALE, voltArc } from './volt.ts';
import type { Note } from './war.ts';

const BLADE = 6.4;
/**
 * A sword off one of his wings: down on its corner, then all four go through the middle at once.
 * Path: where it left, how long it falls, how long it stands, the middle of the square.
 */
export const greatsword: Show = (s, n, a) => {
  const [fx, fy, fz, falls, until, mx, mz] = n.path;
  const stood: Place3 = [n.x, n.y + BLADE * 0.36, n.z];
  const b = a - falls;
  if (b <= 0) {
    const u = a / falls;
    const at: Place3 = [fx + (n.x - fx) * u, fy + 3 + (stood[1] - fy - 3) * u ** 2.2, fz + (n.z - fz) * u];
    s.relics.sword.put(at, [(1 - u) * 0.9, 1, (1 - u) * 0.5], n.yaw + (1 - u) * 6, BLADE, BLADE, 1.4);
    s.beam([at[0], at[1] + 3, at[2]], [at[0], at[1] + 9, at[2]], 1.1, STARLIGHT, n.seed, 0.4);
    s.ring(n.x, n.y, n.z, 2.8 * (1.6 - 0.6 * u), STARLIGHT, n.seed, 0.5);
    return;
  }
  landed(s, n, b);
  // torn out a moment early, laid flat, and through
  const go = way(a, until - 0.16, until);
  const [wx, wz] = [mx - n.x, mz - n.z];
  if (a < until - 0.16) {
    const near = way(a, 0.5, until - 0.16);
    const hum = 0.03 * near * Math.sin(s.time * 60 + n.seed);
    s.relics.sword.put([stood[0] + hum, stood[1], stood[2]], [0, 1, 0], n.yaw, BLADE, BLADE, 0.4 + 1.3 * near);
    s.glow(n.x, n.y + 3.2, n.z, 3, STARLIGHT, 0.3 + 0.7 * near);
    const yaw = n.yaw + 1.571;
    const next: Place3 = [mx + Math.sin(yaw) * 6.2, n.y + 0.5, mz + Math.cos(yaw) * 6.2];
    s.beam([n.x, n.y + 0.5, n.z], next, 0.22 + 0.4 * near, STARLIGHT, n.seed, 0.55 - 0.3 * near);
    return;
  }
  const past = a - until;
  if (past > 0.5) return;
  const far = 2 * go ** 2 + 1.6 * out3(past * 5);
  const at: Place3 = [n.x + wx * far, n.y + 1.9 + 0.4 * (n.seed % 3), n.z + wz * far];
  const size = BLADE * (1 - way(past, 0.25, 0.5));
  s.relics.sword.put(at, [-wx, 6.2 * (1 - go), -wz], n.yaw, size, size, 1.8);
  s.beam([n.x, at[1], n.z], at, 1.4 * fade(past, 0.4), STARLIGHT, n.seed, 0.15 + past);
};
function landed(s: Tempest, n: Note, b: number): void {
  s.glow(n.x, n.y + 0.6, n.z, 6, STARLIGHT, 1.5 * fade(b, 0.18));
  if (b < 0.06) s.fire.field.ring(n.x, n.z, 0, 1.6, 0, 0, 1, 1);
  for (let i = 0; i < 7; i++)
    plate(s, n.x + Math.cos(i * 0.898) * 1.4, n.z + Math.sin(i * 0.898) * 1.4, i * 0.898, b, 0.9, n.seed + i, 0);
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, b, 8, 0.4, 6, n.seed, 0);
}
/** A stretch of the cut: ground stands up on one side, light comes out of the gap. */
function opened(s: Tempest, n: Note, b: number, k: number, i: number, dx: number, dz: number): void {
  const off = -9.3 + i * 1.33;
  const [x, z] = [n.x + dx * off, n.z + dz * off];
  if (b < 0.07) s.fire.field.ring(x, z, 0, 0.9, 0, 0, 1, 1);
  const side = i % 2 ? 1 : -1;
  plate(
    s,
    x + dz * side * 1.1,
    z - dx * side * 1.1,
    Math.atan2(-dx * side, dz * side),
    b - i * 0.006,
    0.8 + 0.6 * dice(n.seed + i, k),
    n.seed + i + k * 20,
    0.6,
  );
  if (b < 0.3 && i % 2)
    s.jet(
      x,
      groundY(x, z),
      z,
      dz * side * 0.4,
      1,
      -dx * side * 0.4,
      3.6 + 2.5 * dice(i, k + 2),
      1.5,
      STARLIGHT,
      n.seed + i + k * 30,
      b / 0.3,
    );
  if (i % 3 === 0) s.dust(x, n.y + 0.8 + b * 1.4, z, 1.6 + b * 2.4, n.seed + i, 0.08 + b * 0.6);
}
function stroke(s: Tempest, n: Note, b: number, k: number, yaw: number): void {
  const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
  const from: Place3 = [n.x - dx * 10, n.y + 1.2, n.z - dz * 10];
  const long = 20 * Math.min(1, b / 0.05);
  const to: Place3 = [from[0] + dx * long, from[1], from[2] + dz * long];
  if (b < 0.5) {
    s.beam(from, to, 3.4 * fade(b, 0.55), STARLIGHT, n.seed + k, b / 0.5);
    s.beam(from, to, 0.9, [1.6, 1.85, 2.2], n.seed + k + 5, b / 0.5);
  }
  for (let i = 0; i < 15; i++) opened(s, n, b, k, i, dx, dz);
}
/** Two strokes across the square, corner to corner, and everything between them opens. */
export const cross: Show = (s, n, a) => {
  if (a > 1.7) return;
  for (const [k, turn] of [0.785, 2.356].entries()) {
    const b = a - k * 0.045;
    if (b > 0) stroke(s, n, b, k, n.yaw + turn);
  }
  s.glow(n.x, n.y + 1.6, n.z, 13, STARLIGHT, 1.9 * fade(a, 0.22));
  s.ring(n.x, n.y, n.z, 3 + 9 * out3(a * 6), STARLIGHT, n.seed, a / 0.45);
  s.fire.stand(n.x, n.z, 0);
  throwSparks(s.fire, 0, 0, a, 34, 13, n.seed);
};
const rim = (n: Note, u: number, r = n.size): Place3 => {
  const turn = n.yaw + TEAR.half * (1 - 2 * u);
  return [n.x + Math.sin(turn) * r, n.y, n.z + Math.cos(turn) * r];
};
const UP = 4;
/** Motes and grit on their way into the wound. */
function drawn(s: Tempest, n: Note, a: number, run: number): void {
  for (let i = 0; i < 34; i++) {
    const v = (a * (0.7 + 0.8 * dice(i, 3)) + dice(n.seed + i, 1)) % 1;
    const u = dice(n.seed + i, 2);
    if (u > run) continue;
    const out = (1 - v) ** 1.3 * (i % 2 ? 6 : -5);
    const p = rim(n, u, n.size + out);
    const y = groundY(p[0], p[2]) + 0.2 + (UP - 0.2) * v ** 0.8;
    if (i % 3) s.glow(p[0], y, p[2], 0.35 + 0.3 * v, BLUE, 1.4 * v);
    else {
      const big = 0.16 * (1 - v * 0.7) * (0.7 + dice(i, 4));
      s.fire.rock.push(p[0], y, p[2], big, big, big, v * 9 + i, v * 7, v * 5, 0.2);
    }
  }
}
/** The sky stands open: it gapes, everything loose is drawn to it, and it trembles before it is shut. */
export const tear: Show = (s, n, a) => {
  const last = TEAR.shut - TEAR.from;
  claws(s, n, a);
  if (a > last + 0.1) return;
  const run = Math.min(1, a / (TEAR.to - TEAR.from));
  const shut = Math.max(0, (a - last + 0.04) / 0.12);
  const gape = 0.3 + 0.7 * Math.min(1, Math.max(0, a - 0.35) / 0.5) + 0.05 * Math.sin(s.time * 23) * (a / last);
  s.cosmos.open(n.x, n.y + UP, n.z, n.yaw, run * 1.06, gape * (1 - Math.min(1, shut)), 1 + shut);
  for (let i = 0; i < 7; i++) {
    const u = (i + 0.5) / 7;
    if (u > run) continue;
    const p = rim(n, u);
    s.fire.field.ring(p[0], p[2], 0, 1.4, 0.8, 0.35, 0.3);
    s.glow(p[0], p[1] + UP, p[2], 3.6, BLUE, 0.35);
    const q = rim(n, u + 0.1 * Math.sin(s.time * 3 + i), n.size + (i % 2 ? 2.6 : -2.6));
    if (i % 2)
      voltArc([p[0], p[1] + UP, p[2]], [q[0], groundY(q[0], q[2]) + 0.1, q[2]], s.time, n.seed + i * 7, 0.6, 0.8);
  }
  drawn(s, n, a, run);
};
function knot(s: Tempest, n: Note, b: number, i: number, N: number): void {
  const p = rim(n, (i + 0.5) / N);
  const [ox, oz] = [(p[0] - n.x) / n.size, (p[2] - n.z) / n.size];
  const q = rim(n, (i + 1.5) / N);
  if (b < 0.3 && i < N - 1) {
    s.beam([p[0], p[1] + UP, p[2]], [q[0], q[1] + UP, q[2]], 2.6 * fade(b, 0.3), [1.1, 1.5, 2.2], n.seed + i, b / 0.3);
  }
  s.glow(p[0], p[1] + UP * 0.6, p[2], 6, BLUE, 1.3 * fade(b, 0.2));
  if (b < 0.4)
    for (const way of [1, -1])
      s.jet(
        p[0],
        p[1] + UP * fade(b, 0.3),
        p[2],
        ox * way * 0.8,
        i % 2 ? 0.7 : -0.35,
        oz * way * 0.8,
        5 + 3 * dice(n.seed + i, 5),
        2,
        i % 4 ? BLUE : STARLIGHT,
        n.seed + i + way,
        b / 0.4,
      );
}
function fallen(s: Tempest, n: Note, b: number, i: number, N: number): void {
  const p = rim(n, (i + 0.5) / N);
  const [ox, oz] = [(p[0] - n.x) / n.size, (p[2] - n.z) / n.size];
  s.ring(p[0], p[1], p[2], 1 + 4.5 * out3(b * 7), BLUE, n.seed + i, b / 0.4);
  for (let k = 0; k < 4; k++)
    plate(s, p[0] + Math.cos(k * 1.6) * 1.7, p[2] + Math.sin(k * 1.6) * 1.7, k * 1.6, b, 1, n.seed + k + i * 5, 0.6);
  for (let k = 0; k < 3; k++)
    s.dust(
      p[0] + ox * k * b * 2,
      p[1] + 1 + b * 1.5,
      p[2] + oz * k * b * 2,
      2 + b * 2.6,
      n.seed + k + i,
      0.08 + b * 0.55,
    );
}
/** Shut by force: the light is a line for an instant, then the line bursts. */
export const snap: Show = (s, n, a) => {
  const N = 11;
  for (let i = 0; i < N; i++) {
    const b = a - Math.abs(i - (N - 1) / 2) * 0.012;
    if (b <= 0) continue;
    knot(s, n, b, i, N);
    if (i % 2 === 0) fallen(s, n, b, i, N);
  }
  arcs(s, n, a);
};
function arcs(s: Tempest, n: Note, a: number): void {
  if (a > 0.6) return;
  for (let i = 0; i < 6; i++) {
    const p = rim(n, (i + 0.5) / 6);
    const q = rim(n, (i + 0.5) / 6 + 0.12, n.size + (i % 2 ? 5 : -4));
    voltArc(
      [p[0], p[1] + 2, p[2]],
      [q[0], groundY(q[0], q[2]) + 0.1, q[2]],
      s.time,
      n.seed + i * 9,
      1,
      fade(a, 0.6),
      PALE,
    );
  }
}
