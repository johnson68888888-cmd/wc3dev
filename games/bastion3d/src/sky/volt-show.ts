// The forge's current at work: forks, chains, the lance's cut and the furrow of the dragon's cannon.
import { DOOM } from '../data/sky-war.ts';
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Tempest } from './storm.ts';
import { AMBER, BLUE, CINDER, ends, fade, GREY, type Place3, part } from './tones.ts';
import { crawl, PALE, VOLT, voltArc } from './volt.ts';
import type { Note } from './war.ts';

/** The piercing round's wake: a hard line of light, air folded behind it, dust ripped off the ground. */
export function railWake(s: Tempest, n: Note, a: number): void {
  const [from, to] = ends(n);
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const front = a * 95;
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const reach = Math.min(1, front / long);
  const tip = part(from, to, reach);
  s.beam(from, tip, 0.9, BLUE, n.seed, 0.2 + a * 1.9);
  for (let k = 0; k < 16; k++) {
    const u = (k + 0.5) / 16;
    const b = a - (u * long) / 95;
    if (b <= 0 || b > 0.9) continue;
    const [x, z] = [from[0] + dx * u * long, from[2] + dz * u * long];
    s.dust(x, groundY(x, z) + 0.4 + b * 0.8, z, 0.8 + b * 2.2, n.seed + k, 0.15 + b, k % 3 ? undefined : GREY);
  }
  if (a < 0.2) s.glow(n.x, n.y, n.z, 7, BLUE, fade(a, 0.2) * 1.5);
}
export function forked(s: Tempest, n: Note, a: number): void {
  const [from, to] = ends(n);
  const main = n.size >= 1;
  // it feels its way down, strikes, then flickers on in the same channel
  const reach = Math.min(1, a / 0.045);
  const life = main ? 0.42 : 0.26;
  const on = fade(a, life) * (a > 0.13 && a < 0.17 ? 0.25 : 1);
  voltArc(from, to, s.time, n.seed, main ? 1.5 : 0.65, on, main ? PALE : VOLT, reach);
  if (!main) return;
  if (a < 0.1) s.fire.field.ring(to[0], to[2], 0, 3, 1, 0.12);
  s.glow(to[0], to[1] + 0.4, to[2], 6, BLUE, 1.7 * fade(a, 0.2));
  s.glow(from[0], from[1], from[2], 3.6, BLUE, 1.6 * fade(a, 0.3));
  s.ring(to[0], to[1], to[2], 0.6 + 4.2 * (1 - Math.exp(-a * 9)), BLUE, n.seed, a / 0.34);
  crawlers(s, to, a, n.seed, 3.4);
  s.fire.stand(to[0], to[2], 0);
  throwRock(s.fire, 0, 0, a, 9, 0.4, 5, n.seed, 0.8);
  throwSparks(s.fire, 0, 0, a, 22, 9, n.seed);
  for (let i = 0; i < 4; i++) s.dust(to[0], to[1] + 0.5 + i * 0.25, to[2], 1.4 + a * 2.4, n.seed + i, 0.1 + a * 0.9);
}
/** Current running out over the ground from a strike. */
function crawlers(s: Tempest, at: readonly number[], a: number, seed: number, r: number, ink = VOLT): void {
  if (a > 0.5) return;
  for (let i = 0; i < 7; i++) {
    const turn = i * 0.9 + dice(seed + i, 11);
    const far = r * (0.6 + 0.5 * dice(seed + i, 12)) * Math.min(1, a * 9);
    const [x, z] = [at[0] + Math.cos(turn) * far, at[2] + Math.sin(turn) * far];
    voltArc([at[0], at[1] + 0.12, at[2]], [x, groundY(x, z) + 0.12, z], s.time, seed + i * 7, 0.45, fade(a, 0.5), ink);
  }
}
/** The bolt leaps from body to body; each link stays lit while the next is struck. */
export function chain(s: Tempest, n: Note, a: number): void {
  const p = n.path;
  for (let k = 0; k + 5 < p.length; k += 3) {
    const b = a - (k / 3) * 0.075;
    if (b <= 0 || b > 0.4) continue;
    const to: Place3 = [p[k + 3], p[k + 4], p[k + 5]];
    voltArc(
      [p[k], p[k + 1], p[k + 2]],
      to,
      s.time,
      n.seed + k,
      1 - k * 0.035,
      fade(b, 0.4),
      VOLT,
      Math.min(1, b / 0.05),
    );
    crawl(to[0], to[1], to[2], 0.75, s.time, n.seed + k, 6, fade(b, 0.4));
    s.glow(to[0], to[1], to[2], 2.6, BLUE, 1.3 * fade(b, 0.18));
    if (b < 0.05) s.fire.field.ring(to[0], to[2], 0, 1.1, 0.8, 0);
  }
}
/** The lance: light the whole way at once, a cut left glowing in the ground, the air still sparking along it. */
export function lanceShot(s: Tempest, n: Note, a: number): void {
  const [from, to] = ends(n);
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  s.beam(from, to, 2.3 * (1 - a * 0.9), BLUE, n.seed, a / 0.62);
  if (a < 0.1) s.beam(from, to, 0.8, [1.6, 1.8, 2], n.seed + 3, a / 0.1);
  s.glow(from[0], from[1], from[2], 8, BLUE, 2 * fade(a, 0.22));
  for (let k = 0; k < 22; k++) {
    const u = (k + 0.5) / 22;
    const [x, z] = [from[0] + dx * u * long, from[2] + dz * u * long];
    if (a < 0.05) s.fire.field.ring(x, z, 0, 0.85, 0.9, 0.85);
    if (k % 2 && a < 0.7) {
      const y = from[1] + (to[1] - from[1]) * u;
      const off = 0.5 + 0.9 * dice(n.seed + k, 14);
      voltArc(
        [x, y, z],
        [x + dz * off, groundY(x, z) + 0.1, z - dx * off],
        s.time,
        n.seed + k,
        0.5,
        fade(a, 0.7) * 0.9,
      );
    }
    s.dust(x, groundY(x, z) + 0.4 + a, z, 1 + a * 2.4, n.seed + k, 0.1 + a * 1.1);
  }
}
/** The dragon's cannon, burning for over a second: the front ploughs out, plates of ground stand up along it. */
export function doom(s: Tempest, n: Note, a: number): void {
  const [from, to] = ends(n);
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const { lasts } = DOOM;
  const front = Math.min(1, a / 0.3);
  const tip = part(from, to, front);
  if (a < lasts + 0.3) {
    const u = a < lasts ? 0.05 : (a - lasts) / 0.3;
    const beat = 1 + 0.12 * Math.sin(a * 60);
    s.beam(from, tip, 5.4 * beat, BLUE, n.seed, u);
    s.beam(from, tip, 2.6, [1.1, 1.5, 2], n.seed + 3, u);
    s.beam(from, tip, 3.6 * beat, AMBER, n.seed + 8, Math.min(0.99, u + 0.35));
    s.glow(from[0], from[1], from[2], (6 + 7 * fade(a, 0.16)) * beat, BLUE, (0.7 + 0.8 * fade(a, 0.16)) * (1 - u));
    if (front < 1 || a < lasts) s.glow(tip[0], tip[1], tip[2], 6 * beat, BLUE, 0.9 * (1 - u));
    camShake(0.035 * (1 - u));
  }
  if (a < 0.4) s.ring(from[0] + dx * 2, groundY(from[0], from[2]), from[2] + dz * 2, 3 + a * 22, BLUE, n.seed, a / 0.4);
  furrow(s, n, a, from, dx, dz, long);
}
function furrow(s: Tempest, n: Note, a: number, from: Place3, dx: number, dz: number, long: number): void {
  for (let k = 0; k < 30; k++) {
    const u = (k + 0.5) / 30;
    const b = a - u * 0.3;
    if (b <= 0 || b > 3) continue;
    const [x, z] = [from[0] + dx * u * long, from[2] + dz * u * long];
    const y = groundY(x, z);
    banks(s, n, b, k, x, y, z, dx, dz);
    if (b < DOOM.lasts) {
      s.fire.field.ring(x, z, 0, 1.7, 1, 1, 0.5);
      if (k % 2) tongue(s, n, b, k, x, y, z);
    }
    if (k % 2) s.fire.smoke(x, y + 0.8 + b * 1.6, z, 1.8 + b * 1.5, n.seed + k, 0.12 + b * 0.5);
  }
}
/** Ground pushed up on both sides of the furrow. */
export function banks(
  s: Tempest,
  n: Note,
  b: number,
  k: number,
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
): void {
  for (const side of [-1, 1]) {
    const j = n.seed + k * 2 + side;
    if (dice(j, 7) < 0.3) continue;
    const off = side * (1.5 + 0.5 * dice(j, 8) + Math.min(b, 0.2) * 3);
    const up = Math.min(1, b / 0.08);
    const sink = Math.max(0, b - 1.9) * 1.1;
    const big = 0.5 + 1.3 * dice(j, 9) ** 2;
    const slip = (dice(j, 13) - 0.5) * 1.6;
    const tip = -side * (0.5 + 0.6 * Math.exp(-b * 1.5) + 0.25 * dice(j, 10));
    const [px, pz] = [x + dz * off + dx * slip, z - dx * off + dz * slip];
    s.fire.crust.push(
      px,
      y + 0.3 * up - sink,
      pz,
      big * 0.8,
      0.7,
      big * up,
      n.yaw + slip * 0.5,
      0,
      tip,
      Math.exp(-b * 0.9),
    );
  }
}
function tongue(s: Tempest, n: Note, b: number, k: number, x: number, y: number, z: number): void {
  const h = 2.2 + 2.6 * dice(n.seed + k + Math.floor(b * 16), 15);
  const [lx, lz] = [(dice(k, 16) - 0.5) * 0.7, (dice(k, 17) - 0.5) * 0.7];
  s.jet(x, y, z, lx, 0.9, lz, h, 1.6, k % 4 > 1 ? BLUE : CINDER, n.seed + k);
}
export function novaBlast(s: Tempest, n: Note, a: number): void {
  const r = n.size;
  if (a < 0.06) s.fire.field.ring(n.x, n.z, 0, r * 0.8, 1, 0.5);
  s.glow(n.x, n.y + 0.6, n.z, r * 3, BLUE, 1.8 * fade(a, 0.2));
  s.ring(n.x, n.y, n.z, r * (0.3 + 1.1 * (1 - Math.exp(-a * 9))), BLUE, n.seed, a / 0.36);
  crawlers(s, [n.x, n.y, n.z], a, n.seed, r * 1.1);
  if (a < 0.35)
    for (let i = 0; i < 5; i++) {
      const turn = i * 1.26 + n.seed;
      s.jet(
        n.x,
        n.y,
        n.z,
        Math.cos(turn) * 0.5,
        0.9,
        Math.sin(turn) * 0.5,
        r * (0.6 + 0.6 * dice(n.seed + i, 6)),
        r * 0.85,
        BLUE,
        n.seed + i,
        a / 0.35,
      );
    }
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 8, 0.45, 6, n.seed, 0.7);
  throwSparks(s.fire, 0, 0, a, 16, 8, n.seed);
}
