// The ground has shut: what the bite throws out of its seams and over the field, the chewing, the lump that runs home
// under the turf, and the bud that falls in.
import { JAWS } from '../data/calamity-matriarch.ts';
import { dice } from '../fx/dice.ts';
import { throwRock } from '../fx/thrown.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD, OFFAL } from './brood.ts';
import { PETALS } from './petals.ts';
import { spent, TAU } from './show-kit.ts';

/** Seam `k` between two petals, as a direction. */
const seam = (o: Omen, k: number): number => o.yaw + (k * TAU) / PETALS;

/** Dust driven out of the five seams in blades. */
function blades(s: Brood, o: Omen, b: number, slow: number): void {
  for (let i = 0; i < PETALS * 9; i++) {
    const j = o.seed + i;
    const u = Math.floor(i / PETALS) / 8;
    const turn = seam(o, i % PETALS);
    const r = o.size * (1.02 - u * 0.95) + slow * (1 - u) * 3.5;
    const y = o.y + o.size * 0.83 * Math.sin(u * 1.5) + slow * (2.2 + 4.6 * u * dice(j, 1));
    const tint = Math.floor(i / PETALS) % 3 ? CLOD : OFFAL;
    s.air.dust(o.x + Math.sin(turn) * r, y, o.z + Math.cos(turn) * r, 2.2 + b * 4.4, j, 0.04 + b * 0.5, tint);
  }
}
/** A wall of dust over the ground, and two rings of its crust thrown up. */
function wave(s: Brood, o: Omen, b: number, slow: number): void {
  for (let i = 0; i < 44; i++) {
    const j = o.seed + i * 5;
    const turn = (i / 44) * TAU + dice(j, 2) * 0.12;
    const r = o.size + 0.6 + slow * (5.5 + 2.5 * dice(j, 3));
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    s.air.dust(x, groundY(x, z) + 0.7 + b * 1.1, z, 3.4 + b * 3.4, j, 0.04 + b * 0.5, CLOD);
  }
  for (let i = 0; i < 36; i++) {
    const k = i < 20 ? 0 : 1;
    const j = o.seed + i * 7 + k * 200;
    const turn = ((i + dice(j, 4) * 0.7) / (20 - k * 4)) * TAU;
    const r = o.size + 1.3 + k * 2.1 + dice(j, 5) * 0.6;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const size = (2.6 - k * 0.8) * (0.6 + 0.6 * dice(j, 6));
    crustPlate(s.air, x, z, Math.PI / 2 - turn, b - k * 0.06, size, j, 1.1 + 0.8 * dice(j, 7), 0);
  }
}
function blood(s: Brood, o: Omen, b: number): void {
  for (let i = 0; i < 26; i++) {
    const j = o.seed + i;
    const turn = seam(o, Math.floor(dice(j, 8) * PETALS)) + (dice(j, 9) - 0.5) * 0.3;
    const [v, lift] = [3 + 6 * dice(j, 10), 4 + 8 * dice(j, 11)];
    const y = o.y + 3 + lift * b - 8.5 * b * b;
    if (y < o.y - 0.2) continue;
    const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
    const r = o.size * 0.45 + v * b;
    const size = 0.14 + 0.34 * dice(j, 12) ** 2;
    s.gore.gob(o.x + dx * r, y, o.z + dz * r, dx * v, lift - 17 * b, dz * v, size, 1 - b);
  }
}
export function snapped(s: Brood, o: Omen, a: number): void {
  const b = a - JAWS.bite;
  if (b <= 0 || b > 3) return;
  camShake(0.075 * Math.exp(-b * 6));
  const slow = spent(b * 5);
  blades(s, o, b, slow);
  wave(s, o, b, slow);
  s.air.fire.stand(o.x, o.z, 0);
  throwRock(s.air.fire, 0, 0, b, 34, 0.8, 15, o.seed, 0);
  blood(s, o, b);
}
/** Chewing squeezes dust out of the seams. */
function chewed(s: Brood, o: Omen, b: number): void {
  if (b <= 0 || b > 0.9) return;
  camShake(0.018 * Math.exp(-b * 12));
  for (let i = 0; i < 15; i++) {
    const turn = seam(o, i % PETALS);
    const u = Math.floor(i / PETALS) / 3;
    const r = o.size * (1 - u * 0.6) + b * 2.4;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    s.air.dust(x, o.y + 0.5 + u * 5 + b, z, 0.8 + b * 2, o.seed + i, 0.1 + b * 0.95, i % 2 ? CLOD : OFFAL);
  }
}
/** The lump lifts the turf on its way back to her head. */
function lump(s: Brood, o: Omen, a: number): void {
  const [from, to] = JAWS.gulp;
  const [lx, lz] = [o.path[0] - o.x, o.path[1] - o.z];
  const whole = Math.hypot(lx, lz);
  const [dx, dz] = [lx / whole, lz / whole];
  const across = Math.atan2(-lx, lz);
  for (let i = 0; i < 22 && a > from; i++) {
    const u = (i + 0.5) / 22;
    const b = a - from - u * (to - from);
    if (b <= 0 || b > 1.4) continue;
    const j = o.seed + i;
    const r = o.size + Math.max(0, whole - o.size) * u;
    const side = i % 2 ? 0.75 : -0.75;
    const [x, z] = [o.x + dx * r + Math.cos(across) * side, o.z + dz * r + Math.sin(across) * side];
    crustPlate(s.air, x, z, across + (side < 0 ? Math.PI : 0), b, 2 + dice(j, 21), j + 90, 0.12, 0);
    s.air.dust(x, groundY(x, z) + 0.7 + b, z, 1.4 + b * 2, j, 0.08 + b * 0.62, CLOD);
  }
}
export function swallowed(s: Brood, o: Omen, a: number): void {
  for (const c of JAWS.chews) chewed(s, o, a - c);
  lump(s, o, a);
  const b = a - JAWS.falls - 0.6;
  if (b <= 0 || b > 1.6) return;
  camShake(0.02 * Math.exp(-b * 8));
  for (let i = 0; i < 40; i++) {
    const j = o.seed + i * 11;
    const turn = i * 2.4;
    const r = o.size * Math.sqrt(dice(j, 1)) + spent(b * 4) * 2.5;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    s.air.dust(x, groundY(x, z) + 0.5 + b * 1.3, z, 1.8 + b * 2.4, j, 0.08 + b * 0.56, CLOD);
  }
}
