// The machines' great skills: the opened rift, the drake's breath and fall, the pulse, and the light that mends.
import { dice } from '../fx/dice.ts';
import { type Ink, ribbonPoint } from '../fx/strike-batch.ts';
import { throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { boom } from './powder-show.ts';
import type { Tempest } from './storm.ts';
import { AMBER, BLUE, CINDER, fade, GREY, type Show } from './tones.ts';
import { crawl, PALE, VOLT, voltArc } from './volt.ts';
import { banks } from './volt-show.ts';
import type { Note } from './war.ts';

/** A leap's start: the ground kicked away and the current left hanging where it stood. */
export const leap: Show = (s, n, a) => {
  if (a > 0.9) return;
  for (let i = 0; i < 9; i++) {
    const turn = n.yaw + Math.PI + (dice(n.seed + i, 1) - 0.5) * 2.4;
    const far = 0.4 + 3.2 * (1 - Math.exp(-a * 6)) * dice(n.seed + i, 2);
    s.dust(n.x + Math.sin(turn) * far, n.y + 0.4 + a, n.z + Math.cos(turn) * far, 0.7 + a * 2, n.seed + i, 0.12 + a);
  }
  if (a > 0.34) return;
  crawl(n.x, n.y + 1.3, n.z, 1.5, s.time, n.seed, 10, fade(a, 0.34), PALE);
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  for (let i = 0; i < 3; i++) {
    const [x, z] = [n.x + dz * (i - 1) * 0.6, n.z - dx * (i - 1) * 0.6];
    voltArc(
      [x, n.y + 0.7 + i * 0.5, z],
      [x + dx * 4, n.y + 0.8 + i * 0.5, z + dz * 4],
      s.time,
      n.seed + i * 5,
      0.6,
      fade(a, 0.3),
    );
  }
};
/** Path: 1 the wolf's howl, 2 the healer's bloom. */
export const pulse: Show = (s, n, a) => {
  const r = n.size;
  const grow = 1 - Math.exp(-a * 5);
  for (let k = 0; k < 3; k++)
    s.ring(
      n.x,
      n.y + k * 0.5,
      n.z,
      r * (0.2 + 1.05 * (1 - Math.exp(-(a - k * 0.06) * 5))),
      BLUE,
      n.seed + k,
      (a - k * 0.06) / 0.5,
    );
  s.glow(n.x, n.y + 2.2, n.z, r * 0.8, BLUE, 1.7 * fade(a, 0.25));
  if (a > 0.7) return;
  for (let i = 0; i < 14; i++) {
    const turn = i * 0.449 + n.seed;
    const [c, d] = [Math.cos(turn), Math.sin(turn)];
    const [near, far] = [r * grow * 0.55, r * grow];
    const [x, z] = [n.x + c * far, n.z + d * far];
    voltArc(
      [n.x + c * near, n.y + 0.9, n.z + d * near],
      [x, groundY(x, z) + 0.15, z],
      s.time,
      n.seed + i * 7,
      0.55,
      fade(a, 0.6),
      i % 3 ? VOLT : PALE,
    );
  }
};
const CURE: Ink = [0.25, 1.35, 1.55];
/** Light wound round a machine from its feet up, seams closing with sparks. Path: the claw it comes from, if any. */
export const mendLight: Show = (s, n, a) => {
  const life = 1.15;
  if (a > life) return;
  const on = Math.min(1, a / 0.08) * fade(a, life);
  const r = n.size;
  if (n.path.length && a < 0.62) {
    const [fx, fy, fz, x, y, z] = n.path;
    const u = a / 0.62;
    s.beam([fx, fy, fz], [x, y, z], 0.75, [0.2, 1.1, 1.3], n.seed, 0.15 + u * 0.8);
    s.glow(fx, fy, fz, 1.6, [0.2, 1.1, 1.3], 1.1 * (1 - u));
    s.fire.stand(x, z, 0);
    for (let i = 0; i < 5; i++) {
      const b = a - i * 0.1;
      if (b <= 0 || b > 0.4) continue;
      const t = i * 2.4 + n.seed;
      const h = y + (2.5 + i * 0.4) * b - 7 * b * b;
      s.fire.spark(x + Math.cos(t) * b * 3.5, h, z + Math.sin(t) * b * 3.5, 0.12, 5 * (1 - b * 2.4), 0.85, 1.5);
    }
  }
  for (let k = 0; k < 2; k++)
    for (let i = 0; i <= 30; i++) {
      const u = i / 30;
      const turn = u * 7.5 + k * Math.PI + a * 5;
      const h = u * r * 2.1 * Math.min(1, a * 3.5);
      const w = 0.11 * Math.sin(u * Math.PI);
      const wide = r * (1.05 - 0.25 * u);
      ribbonPoint(i === 0, n.x + Math.cos(turn) * wide, n.y + 0.15 + h, n.z + Math.sin(turn) * wide, 0, w, 0, CURE, on);
    }
  s.ring(n.x, n.y, n.z, r * (0.7 + 0.7 * a), [0.2, 1.1, 1.3], n.seed, a / 0.6);
  for (let i = 0; i < 12; i++) {
    const turn = i * 2.4 + n.seed;
    const up = ((a * 1.4 + dice(i, 3)) % 1) * r * 2.4;
    s.glow(n.x + Math.cos(turn) * r * 0.9, n.y + up, n.z + Math.sin(turn) * r * 0.9, 0.32, [0.2, 1.1, 1.3], on);
  }
};
/** The ground splits away from the scorpion, glows, and gives its pressure back in columns. */
export const rift: Show = (s, n, a) => {
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const steps = 32;
  for (let k = 0; k < steps; k++) {
    const u = (k + 0.5) / steps;
    const b = a - u * 0.36;
    if (b <= 0) continue;
    const weave = Math.sin(k * 1.9 + n.seed) * 0.45;
    const [x, z] = [n.x + dx * u * n.size + dz * weave, n.z + dz * u * n.size - dx * weave];
    const y = groundY(x, z);
    banks(s, n, b, k, x, y, z, dx, dz);
    if (b < 1.9) s.fire.field.ring(x, z, 0, 1.2, 1, 0.75, 0.5);
    if (b < 0.3)
      s.jet(x, y, z, (dice(k, 3) - 0.5) * 0.8, 0.9, (dice(k, 4) - 0.5) * 0.8, 3.4, 1.7, BLUE, n.seed + k, b / 0.3);
    if (k % 2) s.dust(x, y + 0.7 + b * 1.3, z, 1.5 + b * 1.8, n.seed + k, 0.1 + b * 0.55, k % 4 > 1 ? GREY : undefined);
  }
  for (let k = 0; k < 6; k++) column(s, n, a - 0.55 - k * 0.09, 2 + k * 4, k);
};
function column(s: Tempest, n: Note, b: number, far: number, k: number): void {
  if (b <= 0 || b > 1.3) return;
  const [x, z] = [n.x + Math.sin(n.yaw) * far, n.z + Math.cos(n.yaw) * far];
  const y = groundY(x, z);
  const high = (7.5 + 2 * dice(n.seed + k, 6)) * Math.min(1, b * 14) * (1 - 0.5 * b);
  if (b < 0.6)
    for (let i = 0; i < 4; i++) {
      const [lx, lz] = [(dice(k * 7 + i, 1) - 0.5) * 0.3, (dice(k * 7 + i, 2) - 0.5) * 0.3];
      s.jet(
        x,
        y - 0.2,
        z,
        lx,
        1,
        lz,
        high * (1 - i * 0.18),
        2.5 - i * 0.35,
        i === 1 ? AMBER : BLUE,
        n.seed + k * 5 + i,
        (b / 0.6) ** 2,
      );
    }
  s.glow(x, y + 1, z, 5.4, BLUE, 1.4 * fade(b, 0.3));
  s.ring(x, y, z, 0.8 + 2.6 * (1 - Math.exp(-b * 8)), BLUE, n.seed + k, b / 0.35);
  for (let i = 0; i < 5; i++)
    s.dust(
      x + Math.cos(i * 1.3) * (0.7 + b * 2),
      y + high * 0.3 + b * 2,
      z + Math.sin(i * 1.3) * (0.7 + b * 2),
      1.6 + b * 2.4,
      n.seed + i + k * 9,
      0.15 + b * 0.75,
    );
  s.fire.stand(x, z, 0);
  throwSparks(s.fire, 0, 0, b, 12, 8, n.seed + k);
}
const FLAMES = [AMBER, BLUE, BLUE, CINDER];
/** Star fire out of the drake's jaws. Path: how long, and the point it burns, if it aims at one. */
export const breath: Show = (s, n, a) => {
  const [life, tx, ty, tz] = n.path;
  const [gx, gz] = tx === undefined ? [n.x + Math.sin(n.yaw) * n.size, n.z + Math.cos(n.yaw) * n.size] : [tx, tz];
  const gy = ty ?? groundY(gx, gz);
  const [dx, dy, dz] = [gx - n.x, gy + 0.3 - n.y, gz - n.z];
  const d = Math.hypot(dx, dy, dz) || 1;
  if (a < life + 0.12) {
    const u = a < life ? 0.12 : 0.12 + ((a - life) / 0.12) * 0.85;
    const reach = d * Math.min(1, a / 0.07);
    for (let i = 0; i < 4; i++) {
      const j = n.seed + i;
      const [wx, wy, wz] = [(dice(j, 1) - 0.5) * 0.2, (dice(j, 2) - 0.5) * 0.14, (dice(j, 3) - 0.5) * 0.2];
      const tint = FLAMES[i];
      s.jet(n.x, n.y, n.z, dx / d + wx, dy / d + wy, dz / d + wz, reach * (1.12 - i * 0.12), 2.6 + i * 0.5, tint, j, u);
    }
    s.beam(
      [n.x, n.y, n.z],
      [n.x + (dx / d) * reach, n.y + (dy / d) * reach, n.z + (dz / d) * reach],
      1.3,
      BLUE,
      n.seed,
      u,
    );
    s.glow(n.x, n.y, n.z, 3.6, BLUE, 1.1 * (1 - u));
  }
  if (a > 0.07) burn(s, n, a - 0.07, gx, gy, gz);
};
function burn(s: Tempest, n: Note, b: number, gx: number, gy: number, gz: number): void {
  if (b < 1.6) s.fire.field.ring(gx, gz, 0, 2, 0.8, 0.9, 0.5);
  s.glow(gx, gy + 0.8, gz, 5, BLUE, 1.2 * fade(b, 0.3));
  s.ring(gx, gy, gz, 0.8 + 2.4 * (1 - Math.exp(-b * 7)), CINDER, n.seed, b / 0.35);
  for (let i = 0; i < 6; i++) {
    const turn = i * 1.05 + n.seed;
    const r = 1.7 * dice(n.seed + i, 4) + b * 0.5;
    const [x, z] = [gx + Math.cos(turn) * r, gz + Math.sin(turn) * r];
    const h = (1.6 + 2.2 * dice(n.seed + i, 5)) * Math.min(1, b * 9) * fade(b, 1.5);
    if (h > 0.1) s.fire.flame(x, gy - 0.1, z, h, 1.6, n.seed + i, 0.8);
    if (i % 2) s.fire.smoke(x, gy + 0.9 + b * 2, z, 1.4 + b * 1.4, n.seed + i, 0.1 + b * 0.5);
  }
}
/** The drake comes down as a star: the great blast, with its own current over it. */
export const star: Show = (s, n, a) => {
  boom(s, n, a);
  s.glow(n.x, n.y + 2, n.z, n.size * 2, BLUE, 2 * fade(a, 0.22));
  for (let k = 0; k < 6; k++) {
    const turn = k * 1.047 + n.seed;
    if (a < 0.42)
      s.jet(
        n.x,
        n.y,
        n.z,
        Math.cos(turn) * 0.75,
        0.6,
        Math.sin(turn) * 0.75,
        n.size * 1.25,
        4.2,
        k % 2 ? BLUE : AMBER,
        n.seed + k,
        a / 0.42,
      );
  }
  if (a > 1.1) return;
  for (let i = 0; i < 16; i++) {
    const turn = i * 0.393 + n.seed;
    const far = n.size * 1.25 * Math.min(1, a * 5) * (0.7 + 0.4 * dice(n.seed + i, 7));
    const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
    voltArc(
      [n.x, n.y + 0.4, n.z],
      [x, groundY(x, z) + 0.15, z],
      s.time,
      n.seed + i * 11,
      0.85,
      fade(a, 1.1),
      i % 4 ? VOLT : PALE,
    );
  }
};
