// What a great cast throws into the air: rock, sparks and gobs of melt on arcs, placed from their age.
import { clamp, ease } from '../scar/gestures.ts';
import { dice } from './cards.ts';
import type { FireStage } from './fire-stage.ts';
import type { Melt } from './melt.ts';

/** Pull on everything thrown (m/s²): heavier than life, so the pieces have weight at battle zoom. */
export const PULL = 17;

/** Seconds of flight shown `a` seconds after the throw: quick up, a stop near the top, then down. */
export function flight(a: number): number {
  const up = 0.36;
  const hold = 0.2;
  if (a < up) return a * 1.25;
  if (a < up + hold) return up * 1.25 + (a - up) * 0.12;
  return up * 1.25 + hold * 0.12 + (a - up - hold) * 1.2;
}

/** Gobs off a jet: they rise with it, hang, and rain back. */
export function gobs(
  f: Pick<FireStage, 'at'> & { melt: Melt },
  x: number,
  z: number,
  a: number,
  n: number,
  high: number,
  k: number,
): void {
  if (a <= 0) return;
  const t = flight(a);
  for (let i = 0; i < n; i++) {
    const turn = i * 2.4 + k;
    const lift = Math.sqrt(2 * PULL * high) * (0.5 + 0.55 * dice(i + k * 23, 121));
    if (t > (2 * lift) / PULL) continue;
    const out = (0.6 + 2.6 * dice(i + k * 23, 122)) * (0.5 + high * 0.1);
    const p = f.at(x + Math.cos(turn) * out * t, z + Math.sin(turn) * out * t);
    const size = 0.13 + 0.42 * dice(i + k * 23, 123) ** 3;
    const y = p.y + lift * t - 0.5 * PULL * t * t;
    const { x: wx, z: wz } = p;
    f.melt.gob(
      wx,
      y,
      wz,
      Math.cos(turn) * out,
      lift - PULL * t,
      Math.sin(turn) * out,
      size * (1 - 0.3 * t),
      1 - t * 0.8,
    );
  }
}

/** Loose rock thrown from (x, z): `size` metres at most, up to `lift` and `out` m/s. It lands, rolls out and sinks.
 *  `heat` 1 leaves the ground glowing, 0 is cold earth. */
export function throwRock(
  f: FireStage,
  x: number,
  z: number,
  a: number,
  n: number,
  size: number,
  out: number,
  k: number,
  heat = 1,
): void {
  if (a <= 0 || a > 1.7) return;
  for (let i = 0; i < n; i++) {
    const turn = i * 2.4 + k;
    const speed = out * (0.35 + 0.65 * dice(i + k * 31, 11));
    const lift = 4.6 + 5.4 * dice(i + k * 31, 12);
    const air = (2 * lift) / PULL;
    const t = Math.min(a, air);
    const roll = Math.min(0.3, Math.max(0, a - air)) * 0.5;
    const p = f.at(x + Math.cos(turn) * speed * (t + roll), z + Math.sin(turn) * speed * (t + roll));
    const s = size * (0.3 + 0.7 * dice(i + k * 31, 13) ** 2) * (1 - ease(clamp((a - 1.15) / 0.5)));
    const spin = t * (5 + 6 * dice(i, 14));
    f.rock.push(p.x, p.y + lift * t - 0.5 * PULL * t * t, p.z, s, s, s, turn, spin, spin * 0.7, heat * (1 - a * 0.8));
  }
}

/** Sparks from the same place, faster and lighter than the rock. */
export function throwSparks(f: FireStage, x: number, z: number, a: number, n: number, out: number, k: number): void {
  if (a <= 0 || a > 1.1) return;
  for (let i = 0; i < n; i++) {
    const turn = i * 2.4 + k;
    const life = 0.45 + 0.6 * dice(i + k * 17, 21);
    if (a > life) continue;
    const r = out * (0.3 + 0.7 * dice(i + k * 17, 22)) * a * (1 - 0.35 * a);
    const h = (5 + 8 * dice(i + k * 17, 23)) * a - 0.5 * PULL * a * a;
    const p = f.at(x + Math.cos(turn) * r, z + Math.sin(turn) * r);
    f.spark(p.x, p.y + Math.max(0.05, h), p.z, 0.1, 4 * (1 - a / life), 0.75 - a * 0.5, 1.6);
  }
}
