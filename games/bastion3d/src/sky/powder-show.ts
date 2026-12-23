// Powder and rocket work: muzzle fire, tracers, blasts that roll up into soot, the great missile's pillar.
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import type { Tempest } from './storm.ts';
import { AMBER, BLUE, CINDER, ends, fade, GREY, part } from './tones.ts';
import type { Note } from './war.ts';

export function muzzle(s: Tempest, n: Note, a: number): void {
  const k = n.size;
  const lift = n.path[0] ?? 0;
  const [dx, dy, dz] = [Math.sin(n.yaw) * Math.cos(lift), Math.sin(lift), Math.cos(n.yaw) * Math.cos(lift)];
  if (a < 0.13) {
    const u = a / 0.13;
    s.jet(n.x, n.y, n.z, dx, dy, dz, k * (1.9 + u * 1.6), k * 1.25, CINDER, n.seed, u * u);
    // side blasts out of the brake
    for (const side of [-1, 1])
      s.jet(
        n.x,
        n.y,
        n.z,
        dx * 0.35 - side * dz,
        dy + 0.15,
        dz * 0.35 + side * dx,
        k * 1.2,
        k * 0.7,
        CINDER,
        n.seed + 3,
        u,
      );
    s.glow(n.x, n.y, n.z, k * 2.6, AMBER, 1.1 * (1 - u));
  }
  for (let i = 0; i < 4; i++) {
    const out = k * (0.5 + 2.3 * (1 - Math.exp(-a * 4)) * (0.4 + 0.6 * dice(n.seed + i, 1)));
    s.dust(
      n.x + dx * out,
      n.y + dy * out + a * 0.7,
      n.z + dz * out,
      k * (0.7 + a * 1.9),
      n.seed + i,
      0.12 + a * 1.1,
      GREY,
    );
  }
}
/** Powder and rocket blasts: a fireball that rolls up into soot, earth thrown out, a burning pit. */
export function boom(s: Tempest, n: Note, a: number): void {
  if (n.size > 5) {
    siege(s, n, a);
    return;
  }
  const { fire } = s;
  const r = n.size;
  if (a < 0.06) fire.field.ring(n.x, n.z, 0, r * 0.55, 0, 0.6, 1, 0.9);
  if (a < 0.12) s.glow(n.x, n.y + 0.5, n.z, r * 2.8, AMBER, 1.1 * fade(a, 0.12));
  s.ring(n.x, n.y, n.z, r * (0.5 + 1.1 * (1 - Math.exp(-a * 9))), CINDER, n.seed, a / 0.3);
  for (let i = 0; i < 7; i++) {
    const turn = i * 0.9 + n.seed;
    const out = r * 0.5 * (1 - Math.exp(-a * 7)) * (0.4 + 0.8 * dice(n.seed + i, 3));
    const up = 0.35 + (0.6 + 1.7 * dice(n.seed + i, 4)) * (1 - Math.exp(-a * 3)) * r * 0.6;
    const life = 0.55 + 0.55 * dice(n.seed + i, 5);
    fire.smoke(
      n.x + Math.cos(turn) * out,
      n.y + up,
      n.z + Math.sin(turn) * out,
      r * (0.8 + a * 1.1),
      n.seed + i,
      a / life,
    );
  }
  if (a < 0.34)
    for (let i = 0; i < 6; i++) {
      const turn = i * 1.05 + n.seed;
      const [dx, dz] = [Math.cos(turn) * 0.8, Math.sin(turn) * 0.8];
      s.jet(
        n.x,
        n.y + 0.1,
        n.z,
        dx,
        0.75,
        dz,
        r * (0.8 + 0.9 * dice(n.seed + i, 6)),
        r * 0.5,
        CINDER,
        n.seed + i,
        a / 0.34,
      );
    }
  fire.stand(n.x, n.z, 0);
  throwRock(fire, 0, 0, a, r > 2 ? 7 : 4, 0.3 + r * 0.09, 3 + r, n.seed, 0.7);
  throwSparks(fire, 0, 0, a, 12, 4 + r * 1.6, n.seed);
}
/** The great missile: white heart, a wall of earth, a column of fire under a rolling cap. */
function siege(s: Tempest, n: Note, a: number): void {
  const { fire } = s;
  const r = n.size;
  if (a < 0.08) fire.field.ring(n.x, n.z, 0, r * 0.62, 0, 0.62, 1, 1);
  s.glow(n.x, n.y + 1.5, n.z, r * 2.9, AMBER, 1.5 * fade(a, 0.2));
  s.ring(n.x, n.y, n.z, r * (0.3 + 1.7 * (1 - Math.exp(-a * 7))), CINDER, n.seed, a / 0.42);
  s.ring(n.x, n.y, n.z, r * (0.2 + 2.2 * (1 - Math.exp(-(a - 0.07) * 5))), BLUE, n.seed + 4, (a - 0.07) / 0.5);
  for (let i = 0; i < 26; i++) {
    const cap = i > 12;
    const turn = i * 2.4 + n.seed;
    const rise = (cap ? 7.5 : 1 + 0.42 * i) * (1 - Math.exp(-a * (cap ? 2.4 : 4)));
    const out = (cap ? 1.4 + 2 * (1 - Math.exp(-a * 1.8)) : 1.1) * (0.45 + 0.7 * dice(n.seed + i, 3));
    const life = 1.3 + 1.3 * dice(n.seed + i, 5);
    const size = (cap ? 4.6 : 3.2) * (0.7 + Math.min(1, a) * 0.8);
    fire.smoke(n.x + Math.cos(turn) * out, n.y + 0.7 + rise, n.z + Math.sin(turn) * out, size, n.seed + i, a / life);
  }
  for (let i = 0; i < 20; i++) {
    const turn = i * 0.3142 + n.seed;
    const out = r * (0.25 + 1.15 * (1 - Math.exp(-a * 4.5)));
    const [x, z] = [n.x + Math.cos(turn) * out, n.z + Math.sin(turn) * out];
    s.dust(x, groundY(x, z) + 0.7, z, 2.2 + a * 2, n.seed + i, 0.08 + a * 0.75);
  }
  if (a < 0.5)
    for (let i = 0; i < 16; i++) {
      const turn = i * 2.4 + n.seed;
      const out = r * 0.34 * dice(n.seed + i, 2);
      const [x, z] = [n.x + Math.cos(turn) * out, n.z + Math.sin(turn) * out];
      const high = r * (0.6 + 0.9 * dice(n.seed + i, 6)) * Math.min(1, a * 12) * (1 - a * 1.5);
      fire.flame(x, n.y - 0.2, z, high, 3.4, n.seed + i, 0.75);
    }
  for (let i = 0; i < 16; i++) slab(s, n, a, i, r);
  fire.stand(n.x, n.z, 0);
  throwRock(fire, 0, 0, a, 26, 0.85, 11, n.seed, 1);
  throwSparks(fire, 0, 0, a, 46, 15, n.seed);
}
/** A plate of the ground broken loose round a crater: thrown up on edge, it falls outward and sinks. */
function slab(s: Tempest, n: Note, a: number, i: number, r: number, heat = 1): void {
  if (a > 2.6) return;
  const turn = i * 0.3927 + dice(n.seed + i, 9) * 0.25;
  const out = r * (0.42 + 0.14 * (i % 3)) + Math.min(a, 0.3) * 2;
  const [x, z] = [n.x + Math.cos(turn) * out, n.z + Math.sin(turn) * out];
  const up = Math.min(1, a / 0.09);
  const sink = Math.max(0, a - 1.8) * 1.2;
  const big = 0.9 + 0.8 * dice(n.seed + i, 8);
  const tip = 0.35 + 0.75 * Math.exp(-a * 1.6) + 0.2 * (i % 2);
  s.fire.crust.push(
    x,
    groundY(x, z) + 0.25 * up - sink,
    z,
    big * up,
    0.7,
    big * 0.8,
    -turn,
    0,
    tip,
    heat * Math.exp(-a * 1.1),
  );
}
export function pock(s: Tempest, n: Note, a: number): void {
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 8, 0.4, 6, n.seed, 0.6);
  throwSparks(s.fire, 0, 0, a, 16, 9, n.seed);
  for (let i = 0; i < 4; i++) s.dust(n.x, n.y + 0.4 + i * 0.3, n.z, 1 + a * 3 + i * 0.2, n.seed + i, 0.1 + a);
}
export function tracer(s: Tempest, n: Note, a: number): void {
  const [from, to] = ends(n);
  const d = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) || 1;
  const head = (a * 150) / d;
  if (head < 1.1) {
    s.beam(part(from, to, head - 3.4 / d), part(from, to, head), 0.15, AMBER, n.seed, 0.15);
  }
  if (a < 0.05) {
    const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
    const long = 1.1 + 0.9 * dice(n.seed, 7);
    s.jet(from[0], from[1], from[2], dx, 0, dz, long, 0.85, CINDER, n.seed, a * 9);
    s.glow(from[0], from[1], from[2], 2.4, AMBER, 0.9);
  }
  const b = a - d / 150;
  if (b <= 0 || b > 0.4) return;
  s.fire.stand(to[0], to[2], 0);
  throwSparks(s.fire, 0, 0, b * 1.4, 4, 4, n.seed);
  if (!n.size) s.dust(to[0], to[1] + 0.3 + b, to[2], 0.5 + b * 1.8, n.seed, 0.15 + b * 2);
}
export function lift(s: Tempest, n: Note, a: number): void {
  if (a > 2.2) return;
  if (a < 0.7) s.fire.field.ring(n.x, n.z, 0, 2.4, 0, 0.6, 0.4, 0.9);
  for (let i = 0; i < 24; i++) {
    const born = (i % 12) * 0.05;
    const b = a - born;
    if (b <= 0) continue;
    const turn = i * 2.4 + n.seed;
    const out = 1 + 6 * (1 - Math.exp(-b * 1.9)) * (0.6 + 0.5 * dice(n.seed + i, 3));
    const [x, z] = [n.x + Math.cos(turn) * out, n.z + Math.sin(turn) * out];
    s.dust(x, groundY(x, z) + 0.7 + b * 0.8, z, 1.7 + b * 2.4, n.seed + i, 0.1 + b * 0.55, GREY);
  }
}
export function spark(s: Tempest, n: Note, a: number): void {
  if (a > 0.6) return;
  s.glow(n.x, n.y, n.z, n.size * 2.4, AMBER, 1.6 * fade(a, 0.12));
  for (let i = 0; i < 10; i++) {
    const turn = n.yaw + (dice(n.seed + i, 18) - 0.5) * 2;
    const v = 4 + 9 * dice(n.seed + i, 19);
    const y = n.y + (1 + 5 * dice(n.seed + i, 20)) * a - 9 * a * a;
    s.fire.spark(n.x + Math.sin(turn) * v * a, y, n.z + Math.cos(turn) * v * a, 0.13, 4 * fade(a, 0.5), 0.8, 1.5);
  }
}
