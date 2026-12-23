// The machines' blows: fists that break the ground, claws, the falcon's late boom, the arbiter's cuts and blades.
import { dice } from '../fx/dice.ts';
import type { Ink } from '../fx/strike-batch.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import type { Tempest } from './storm.ts';
import { AMBER, BLUE, fade, GREY, type Place3, type Show } from './tones.ts';
import { crawl, PALE, voltArc } from './volt.ts';
import type { Note } from './war.ts';

export const out3 = (k: number): number => 1 - Math.exp(-k);
export const fist: Show = (s, n, a) => {
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  s.glow(n.x, n.y, n.z, 3.4, BLUE, 1.9 * fade(a, 0.14));
  if (a < 0.2)
    for (let i = 0; i < 5; i++) {
      const turn = n.yaw + (i - 2) * 0.42;
      s.jet(
        n.x,
        n.y,
        n.z,
        Math.sin(turn),
        0.12 * (i % 2),
        Math.cos(turn),
        2.6 - Math.abs(i - 2) * 0.5,
        1,
        BLUE,
        n.seed + i,
        a / 0.2,
      );
    }
  for (let i = 0; i < 8; i++) {
    const turn = n.yaw + (dice(n.seed + i, 1) - 0.5) * 1.5;
    const far = 0.5 + 3.4 * out3(a * 6) * (0.4 + 0.6 * dice(n.seed + i, 2));
    s.dust(
      n.x + Math.sin(turn) * far,
      n.y - 0.5 + a,
      n.z + Math.cos(turn) * far,
      0.8 + a * 2.4,
      n.seed + i,
      0.12 + a * 0.95,
    );
  }
  s.ring(n.x + dx, groundY(n.x, n.z), n.z + dz, 0.6 + 2.6 * out3(a * 9), BLUE, n.seed, a / 0.3);
  s.fire.stand(n.x, n.z, 0);
  throwSparks(s.fire, 0, 0, a, 14, 7, n.seed);
};
/** A plate of ground heaved up on edge at (x, z), leaning away along `turn`; it drops back and sinks. */
export function plate(
  s: Tempest,
  x: number,
  z: number,
  turn: number,
  a: number,
  big: number,
  seed: number,
  heat: number,
): void {
  if (a <= 0 || a > 2.2) return;
  const up = Math.min(1, a / 0.07);
  const sink = Math.max(0, a - 1.2) * 1.4;
  const tip = 0.25 + 0.95 * Math.exp(-a * 2.1) + 0.25 * dice(seed, 9);
  const hop = Math.max(0, 0.16 * Math.sin(Math.min(1, a / 0.34) * Math.PI)) * big;
  s.fire.crust.push(
    x,
    groundY(x, z) + 0.02 * up + hop - sink,
    z,
    big * up,
    1.1,
    big * 1.25,
    -turn,
    0,
    tip,
    heat * Math.exp(-a * 1.6),
  );
}
/** Path: how many waves, and whether they are the titan's. */
export const quake: Show = (s, n, a) => {
  const [waves, great = 0] = n.path;
  const gap = great ? 0.2 : 0.1;
  const heavy = n.size > 6 ? 1.35 : 0.85;
  s.glow(n.x, n.y + 0.6, n.z, n.size * 0.9, BLUE, 1.7 * fade(a, 0.2));
  for (let k = 0; k < waves; k++) {
    const b = a - k * gap;
    if (b <= 0) continue;
    const r = waves > 1 ? (n.size * (k + 0.9)) / waves : n.size * 0.55;
    wave(s, n, b, k, r, heavy);
    s.ring(n.x, n.y, n.z, r * (0.75 + 0.5 * out3(b * 8)), k % 2 ? AMBER : BLUE, n.seed + k, b / 0.4);
  }
  for (let i = 0; i < 9; i++) crack(s, n, a, i, n.size * (0.7 + 0.4 * dice(n.seed + i, 5)));
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, great ? 26 : 13, 0.45 * heavy, 5 + n.size * 0.6, n.seed, 0.5);
};
function wave(s: Tempest, n: Note, b: number, k: number, r: number, heavy: number): void {
  const many = Math.round(r * 2.6 + 4);
  for (let i = 0; i < many; i++) {
    const j = n.seed + i * 3 + k * 71;
    const turn = ((i + dice(j, 1) * 0.6) / many) * 6.2832;
    const far = r * (0.88 + 0.24 * dice(j, 2));
    const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
    plate(s, x, z, turn, b - dice(j, 3) * 0.05, heavy * (0.75 + 0.7 * dice(j, 4)), j, k ? 0.25 : 0.7);
    if (i % 2) continue;
    const roll = far + 2.4 * out3(b * 3);
    s.dust(
      n.x + Math.cos(turn) * roll,
      groundY(x, z) + 0.6 + b * 1.1,
      n.z + Math.sin(turn) * roll,
      1.5 * heavy + b * 2.2,
      j,
      0.1 + b * 0.8,
      i % 4 ? undefined : GREY,
    );
  }
}
/** Current running out through the broken ground. */
function crack(s: Tempest, n: Note, a: number, i: number, r: number): void {
  if (a > 0.7) return;
  const turn = i * 0.698 + dice(n.seed, 6);
  const reach = r * Math.min(1, a * 6);
  const [x, z] = [n.x + Math.cos(turn) * reach, n.z + Math.sin(turn) * reach];
  voltArc([n.x, n.y + 0.2, n.z], [x, groundY(x, z) + 0.15, z], s.time, n.seed + i * 9, 0.6, fade(a, 0.7));
}
/** Three parallel wounds in the air, torn from one side to the other. */
export const rend: Show = (s, n, a) => {
  const k = n.size;
  const [rx, rz] = [-Math.cos(n.yaw), Math.sin(n.yaw)];
  const side = n.seed % 2 ? 1 : -1;
  const grown = Math.min(1, a / 0.07);
  for (let i = -1; i <= 1; i++) {
    const [lo, hi] = [-1.1 * k * side, 1.1 * k * side];
    const at = (u: number, up: number): Place3 => [
      n.x + rx * u + Math.sin(n.yaw) * i * 0.4 * k,
      n.y + up + i * 0.36 * k,
      n.z + rz * u + Math.cos(n.yaw) * i * 0.4 * k,
    ];
    voltArc(
      at(lo, 0.7 * k),
      at(lo + (hi - lo) * grown, 0.7 * k - 1.3 * k * grown),
      s.time,
      n.seed + i * 13,
      1.05,
      fade(a, 0.32),
      PALE,
    );
  }
  s.glow(n.x, n.y, n.z, 2.6 * k, BLUE, 1.5 * fade(a, 0.16));
  if (a < 0.4) crawl(n.x, n.y, n.z, 0.9 * k, s.time, n.seed, 6, fade(a, 0.4));
  s.fire.stand(n.x, n.z, 0);
  throwSparks(s.fire, 0, 0, a, 12, 6, n.seed);
};
/** A lane that bursts open: behind the falcon, and along the arbiter's cut. */
interface Lane {
  high: number;
  thread: number;
  lag: number;
  out: readonly [number, number];
  puff: number;
  slab: number;
  spout: number;
  flash: number;
  ink: Ink;
}
const BOOM: Lane = {
  high: 1,
  thread: 0.5,
  lag: 0.28,
  out: [0.8, 3.2],
  puff: 1.5,
  slab: 0.85,
  spout: 3.6,
  flash: 3.4,
  ink: BLUE,
};
const SLIT: Lane = {
  high: 1.4,
  thread: 0.35,
  lag: 0.06,
  out: [0.5, 1.6],
  puff: 0.8,
  slab: 0.55,
  spout: 2.2,
  flash: 2.6,
  ink: [0.6, 1.1, 2],
};
/** The boom that comes after: a dull line first, then the lane bursts open from its near end. Path: how late, and
 *  whether it is a cut (no dust walls, more light). */
export const gale: Show = (s, n, a) => {
  const [late, cut = 0] = n.path;
  const w = cut ? SLIT : BOOM;
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const y = n.y + w.high;
  const from: Place3 = [n.x, y, n.z];
  const to: Place3 = [n.x + dx * n.size, y, n.z + dz * n.size];
  if (a < late + 0.05) s.beam(from, to, w.thread, BLUE, n.seed, 0.45);
  const steps = 14;
  for (let k = 0; k < steps; k++) {
    const u = (k + 0.5) / steps;
    const b = a - late - u * w.lag;
    if (b > 0 && b <= 1.6) stretch(s, n, b, k, n.x + dx * u * n.size, n.z + dz * u * n.size, w);
  }
  const b = a - late;
  if (b > 0 && b < 0.3) s.beam(from, to, w.flash, w.ink, n.seed + 2, b / 0.3);
};
function stretch(s: Tempest, n: Note, b: number, k: number, x: number, z: number, w: Lane): void {
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const g = groundY(x, z);
  const far = w.out[0] + w.out[1] * out3(b * 6);
  for (const side of [-1, 1]) {
    const j = n.seed + k * 5 + side;
    const [ox, oz] = [dz * side, -dx * side];
    // the wall of dust: a low row and a high one, rolling outwards
    for (let row = 0; row < 2; row++) {
      const r = far * (0.75 + 0.5 * dice(j, 30 + row));
      const up = 0.6 + row * 1.1 + b * (1.2 + dice(j, 32));
      s.dust(x + ox * r, g + up, z + oz * r, w.puff * (1.3 - row * 0.3) + b * 2.6, j * 2 + row, 0.05 + b * 0.62);
    }
    const slip = (dice(j, 33) - 0.5) * 1.8;
    const off = 0.9 + 0.7 * dice(j, 34);
    if (dice(j, 35) > 0.3)
      plate(
        s,
        x + ox * off + dx * slip,
        z + oz * off + dz * slip,
        Math.atan2(oz, ox) + slip * 0.4,
        b,
        w.slab * (0.5 + dice(j, 36)),
        j,
        0.3,
      );
    if (b >= 0.24 || dice(j, 37) < 0.45) continue;
    const lean = 0.35 + 0.8 * dice(j, 38);
    s.jet(
      x + ox * 0.4,
      g,
      z + oz * 0.4,
      ox * lean + dx * 0.4,
      0.7,
      oz * lean + dz * 0.4,
      w.spout * (0.5 + dice(j, 39)),
      1.5,
      BLUE,
      j,
      b / 0.24,
    );
  }
}
