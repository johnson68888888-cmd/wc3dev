// What the first form's blows leave in the air and on the ground: rings of the cannon, gusts, geysers, the unveiling.
import { dice } from '../fx/dice.ts';
import { type Ink, ribbonPoint } from '../fx/strike-batch.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { out3, plate } from './blow-show.ts';
import { spire } from './dragon-show.ts';
import type { Tempest } from './storm.ts';
import { BLUE, fade, GREY, type Place3, type Show, STARLIGHT } from './tones.ts';
import { banks } from './volt-show.ts';
import type { Note } from './war.ts';

// The emperor's great moves where they land: the wind of his wings, the furrow of the cannon, the four swords, the
// wound in the sky.

const WIND: Ink = [0.2, 0.62, 1.7];
const WHITE: Ink = [1.2, 1.6, 2.2];

/** A circle of light round (x, y, z) that stands across the way `yaw`; `gap` 0..1 of it is open, in `cuts` pieces. */
export function hoop(at: Place3, yaw: number, r: number, w: number, ink: Ink, on: number, turn = 0, cuts = 1): void {
  if (on <= 0.02 || r < 0.05) return;
  const [rx, rz] = [-Math.cos(yaw), Math.sin(yaw)];
  const span = (Math.PI * 2) / cuts;
  const N = Math.ceil(36 / cuts);
  for (let c = 0; c < cuts; c++)
    for (let i = 0; i <= N; i++) {
      const a = turn + c * span + (cuts > 1 ? 0.78 : 1) * span * (i / N);
      const [s, h] = [Math.cos(a), Math.sin(a)];
      ribbonPoint(
        i === 0,
        at[0] + rx * s * r,
        at[1] + h * r,
        at[2] + rz * s * r,
        rx * s * w,
        h * w,
        rz * s * w,
        ink,
        on,
      );
    }
}
function crescent(n: Note, r: number, on: number): void {
  for (const [k, up, w, ink] of [
    [0, 0.9, 0.55, WHITE],
    [0.9, 2.3, 0.9, WIND],
    [1.9, 3.9, 0.7, WIND],
    [3.1, 1.6, 0.35, WHITE],
  ] as const)
    for (let i = 0; i <= 34; i++) {
      const v = (i / 34) * 2 - 1;
      const turn = n.yaw + v * 1.02;
      const thick = w * (1 - v * v) ** 0.6;
      const far = r - k - 1.4 * v * v;
      const [c, d] = [Math.sin(turn), Math.cos(turn)];
      const [x, z] = [n.x + c * far, n.z + d * far];
      const y = groundY(x, z) + up * (1 - 0.35 * v * v);
      ribbonPoint(i === 0, x, y, z, c * thick * 0.45, thick, d * thick * 0.45, ink, on * 0.85);
    }
}
/** Plates of ground in the wind's way. */
function lifted(s: Tempest, n: Note, a: number): void {
  for (let ring = 0; ring < 4; ring++)
    for (let i = 0; i < 9; i++) {
      const far = 4.5 + ring * ((n.size - 6) / 4);
      const turn = n.yaw + (i / 8 - 0.5) * 1.9 + dice(n.seed + i + ring * 9, 5) * 0.12;
      const [x, z] = [n.x + Math.sin(turn) * far, n.z + Math.cos(turn) * far];
      plate(
        s,
        x,
        z,
        Math.PI / 2 - turn,
        a - 0.05 - ring * 0.08,
        0.6 + 0.6 * dice(i + ring * 9, 6),
        n.seed + i + ring * 11,
        0.12,
      );
    }
}
/** A crescent of wind: two bright edges with torn air between them, blades of light in it, the ground lifted under. */
export const squall: Show = (s, n, a) => {
  const life = 0.62;
  if (a > life + 0.9) return;
  const run = Math.min(1, a / 0.38);
  const r = 3.5 + (n.size - 3.5) * (1 - (1 - run) ** 1.5);
  const on = a < 0.38 ? 1 : fade(a - 0.38, life - 0.38);
  if (on > 0) crescent(n, r, on);
  for (let i = 0; i < 22; i++) {
    const v = ((i + dice(n.seed + i, 1)) / 22) * 2 - 1;
    const turn = n.yaw + v;
    const [c, d] = [Math.sin(turn), Math.cos(turn)];
    // feathers of light ahead of it, dust behind it
    const far = r + 0.8 + 1.6 * dice(n.seed + i, 2) - 1.2 * v * v;
    const [x, z] = [n.x + c * far, n.z + d * far];
    const y = groundY(x, z);
    if (on > 0.05) {
      const h = y + 0.6 + 3.2 * dice(n.seed + i, 3);
      s.beam([x - c * 2.6, h, z - d * 2.6], [x, h - 0.15, z], 0.42, BLUE, n.seed + i, 0.2 + 0.6 * (1 - on));
    }
    const roll = Math.min(n.size + 2, r + a * 2) * (0.7 + 0.3 * dice(n.seed + i, 4));
    s.dust(
      n.x + c * roll,
      y + 0.7 + a * 1.4,
      n.z + d * roll,
      1.8 + a * 3,
      n.seed + i,
      0.08 + a * 0.7,
      i % 3 ? undefined : GREY,
    );
  }
  lifted(s, n, a);
};
function glass(s: Tempest, n: Note, a: number): void {
  const r = n.size;
  for (let i = 0; i < 4; i++) {
    const turn = i * 1.571 + dice(n.seed, 3) * 6;
    const far = i ? r * 0.35 : 0;
    const long = r * (i ? 0.85 : 1.5) * (0.8 + 0.4 * dice(n.seed + i, 4));
    spire(
      s,
      n.x + Math.cos(turn) * far,
      n.z + Math.sin(turn) * far,
      turn,
      a - i * 0.02,
      long,
      n.seed + i,
      0.5 + 0.06 * i,
    );
  }
}
/** The ground gives its pressure back in one hard column. */
export const geyser: Show = (s, n, a) => {
  const r = n.size;
  const high = r * 2.6 * Math.min(1, a * 13) * (1 - 0.45 * a);
  glass(s, n, a);
  if (a < 0.3)
    for (let i = 0; i < 2; i++) {
      const [lx, lz] = [(dice(n.seed + i, 1) - 0.5) * 0.5, (dice(n.seed + i, 2) - 0.5) * 0.5];
      const tint = i === 1 ? STARLIGHT : BLUE;
      s.jet(
        n.x,
        n.y - 0.2,
        n.z,
        lx,
        1,
        lz,
        high * 0.75 * (1 - i * 0.17),
        r * (0.6 - i * 0.13),
        tint,
        n.seed + i,
        (a / 0.3) ** 2,
      );
    }
  if (a < 0.08) s.fire.field.ring(n.x, n.z, 0, r * 0.6, 1, 0);
  s.glow(n.x, n.y + 1, n.z, r * 2.1, BLUE, 1.1 * fade(a, 0.2));
  s.ring(n.x, n.y, n.z, r * (0.25 + 1.0 * out3(a * 8)), BLUE, n.seed, a / 0.34);
  for (let i = 0; i < 5; i++)
    plate(
      s,
      n.x + Math.cos(i * 1.257) * r * 0.5,
      n.z + Math.sin(i * 1.257) * r * 0.5,
      i * 1.257,
      a,
      0.45 + r * 0.14,
      n.seed + i,
      0.6,
    );
  for (let i = 0; i < 4; i++)
    s.fire.smoke(
      n.x + Math.cos(i * 1.6) * (0.5 + a),
      n.y + 1 + high * 0.3 + a * 2,
      n.z + Math.sin(i * 1.6) * (0.5 + a),
      1.4 + a * 2,
      n.seed + i,
      0.15 + a * 0.65,
    );
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 6, 0.4, 7, n.seed, 0.8);
  throwSparks(s.fire, 0, 0, a, 10, 9, n.seed);
};
/** Fire that spills over the edge of the trench. */
function vent(s: Tempest, n: Note, b: number, k: number, x: number, z: number): void {
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const h = 2.8 + 3.4 * dice(n.seed + k + Math.floor(b * 16), 15);
  const side = k % 4 > 1 ? 1 : -1;
  const [ox, oz] = [dz * side, -dx * side];
  const [px, pz] = [x + ox * 1.6, z + oz * 1.6];
  const tint = k % 3 ? BLUE : STARLIGHT;
  s.jet(px, groundY(x, z), pz, ox * 0.45 + dx * 0.5, 0.8, oz * 0.45 + dz * 0.5, h, 1.8, tint, n.seed + k);
}
/** The sides of the trench turn to glass, and go with the blast that follows. */
function wall(s: Tempest, n: Note, b: number, k: number, u: number, [x, z]: readonly [number, number]): void {
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const side = k % 4 ? 1 : -1;
  const long = 2.6 + 2 * dice(n.seed + k, 21);
  const [gx, gz] = [x + dz * side * 3, z - dx * side * 3];
  spire(s, gx, gz, Math.atan2(-dx * side, dz * side), b, long, n.seed + k, 1.45 + 0.18 * u);
}
/** What the cannon does to the ground: a trench that opens as the front passes, walls standing up along it. */
export const furrow: Show = (s, n, a) => {
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const steps = 34;
  for (let k = 0; k < steps; k++) {
    const u = (k + 0.5) / steps;
    const b = a - u * 0.28;
    if (b <= 0 || b > 3.6) continue;
    const [x, z] = [n.x + dx * u * n.size, n.z + dz * u * n.size];
    const y = groundY(x, z);
    banks(s, n, b, k, x, y, z, dx * 1.25, dz * 1.25);
    if (b < 1.5) s.fire.field.ring(x, z, 0, 2.2, 1, 0, 0.5);
    if (b < 0.5 && k % 4 === 1) vent(s, n, b, k, x, z);
    if (k % 2 === 0) wall(s, n, b, k, u, [x, z]);
    if (k % 2) s.fire.smoke(x, y + 0.9 + b * 1.7, z, 2 + b * 1.6, n.seed + k, 0.12 + b * 0.35);
    else
      s.dust(x + dz * 3 * Math.sin(k), y + 0.6 + b, z - dx * 3 * Math.sin(k), 1.8 + b * 1.6, n.seed + k, 0.1 + b * 0.3);
  }
};
/** The old armour goes: light bursts through every seam of the shell while the second body shows. */
export const unveil: Show = (s, n, a) => {
  if (a > 1.1) return;
  const line = n.y + 1.1 + (12.3 * a) / 0.68;
  if (a < 0.72)
    for (let i = 0; i < 12; i++) {
      const turn = i * 0.524 + a * 4;
      const [c, d] = [Math.cos(turn), Math.sin(turn)];
      const r = 2 * Math.sin(Math.min(1, a / 0.7) * 2.6 + 0.4);
      s.jet(
        n.x + c * r,
        line,
        n.z + d * r,
        c,
        0.25,
        d,
        3 + 2 * dice(n.seed + i, 1),
        1.3,
        i % 4 ? BLUE : STARLIGHT,
        n.seed + i,
        0.25,
      );
    }
  s.glow(n.x, Math.min(line, n.y + 9.5), n.z, 9, BLUE, 1.5 * fade(a, 0.9));
  s.fire.stand(n.x, n.z, 5);
  throwSparks(s.fire, 0, 0, a, 40, 14, n.seed);
};
