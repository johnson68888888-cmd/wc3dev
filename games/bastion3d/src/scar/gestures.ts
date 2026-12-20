// Gestures the boss blows share: slabs heaving up, stone and liquid thrown out, dust running from the blow. World
// metres; every piece comes from the blow's age and a seed, so replays and pauses agree.
import { TAU } from '@wc3dev/core';
import { Vector3 } from 'three/webgpu';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import type { Soil } from './soil.ts';
import { AIRBORNE, stones } from './stage.ts';

type Rgb = readonly [number, number, number];
const FALL = 15;
export const clamp = (v: number): number => Math.min(1, Math.max(0, v));
export const ease = (v: number): number => v * v * (3 - 2 * v);
/** Snaps up, overshoots and settles at 1. */
export const heave = (v: number): number => (v >= 1 ? 1 : v <= 0 ? 0 : 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2);
/** Few big ones, many small: 0..1 for item `i` of kind `k`. */
export const rare = (i: number, k: number): number => dice(i, k) ** 2.2;

const dir = new Vector3();

/** `body` lit by `light` at strength `k`, written to `mixed`. */
const mixed: [number, number, number] = [0, 0, 0];
export function litBy(body: Rgb, light: Rgb, k: number): Rgb {
  for (let i = 0; i < 3; i++) mixed[i] = body[i] + light[i] * k;
  return mixed;
}

/** A slab `big` wide and `high` tall, `up` 0..1 out of the ground, tipped by `lean` away from `yaw`. */
export function slab(
  x: number,
  z: number,
  yaw: number,
  big: number,
  high: number,
  up: number,
  lean: number,
  heat: number,
  k: number,
): void {
  const y = groundY(x, z) - high * 0.62 + high * 0.8 * up;
  const turn = yaw + (dice(k, 101) - 0.5) * 1.3;
  stones.push(x, y, z, big * 1.5, high * 1.5, big * 0.72, turn, lean * up, (dice(k, 102) - 0.5) * 0.9, heat);
}

/** Loose stone thrown from (x, z) up to `size` m: it flies, lands, rolls out and sinks within 1.9 s. */
export function fling(
  x: number,
  z: number,
  a: number,
  n: number,
  size: number,
  out: number,
  up: number,
  k: number,
): void {
  if (a <= 0 || a > 1.9) return;
  for (let i = 0; i < n; i++) {
    const id = i + k * 31;
    const turn = i * 2.4 + k + dice(id, 110);
    const speed = out * (0.25 + 0.75 * dice(id, 111));
    const lift = up * (0.45 + 0.55 * dice(id, 112));
    const air = (2 * lift) / FALL;
    const t = Math.min(a, air);
    const d = speed * (t + Math.min(0.3, Math.max(0, a - air)) * 0.5);
    const px = x + Math.cos(turn) * d;
    const pz = z + Math.sin(turn) * d;
    const s = size * (0.22 + 0.78 * rare(id, 113)) * (1 - ease(clamp((a - 1.3) / 0.55)));
    const spin = t * (5 + 6 * dice(id, 114));
    stones.push(px, groundY(px, pz) + lift * t - 0.5 * FALL * t * t, pz, s, s, s, turn, spin, spin * 0.7, 0);
  }
}

/** Drops thrown out with the blow, stretched along their flight, gone where they land. */
export function spray(x: number, z: number, a: number, n: number, out: number, up: number, hue: Rgb, k: number): void {
  if (a <= 0 || a > 1.3) return;
  const { drop } = AIRBORNE;
  drop.tint(...hue);
  for (let i = 0; i < n; i++) {
    const id = i + k * 53;
    const turn = i * 2.4 + k * 1.7 + dice(id, 120);
    const speed = out * (0.2 + 0.8 * dice(id, 121));
    const lift = up * (0.35 + 0.65 * dice(id, 122));
    const h = 0.25 + lift * a - 0.5 * FALL * a * a;
    if (h < 0) continue;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const px = x + c * speed * a;
    const pz = z + s * speed * a;
    const vy = lift - FALL * a;
    const fast = Math.hypot(speed, vy);
    dir.set((c * speed) / fast, vy / fast, (s * speed) / fast);
    const big = 0.05 + 0.13 * rare(id, 123);
    drop.along(px, groundY(px, pz) + h, pz, big, big * (1.5 + fast * 0.16), dir, id, 1);
  }
}

/** Soft light standing over the cracks at the moment of the blow: a few large, many small, gone within 0.4 s. */
export function glare(
  x: number,
  z: number,
  a: number,
  n: number,
  reach: number,
  size: number,
  hue: Rgb,
  k: number,
): void {
  if (a <= 0 || a > 0.45) return;
  const { halo } = AIRBORNE;
  for (let i = 0; i < n; i++) {
    const id = i + k * 23;
    const show = 0.2 * (0.4 + 0.6 * dice(id, 160)) * Math.exp(-a * (7 + 6 * dice(id, 161)));
    const turn = i * 2.4 + k;
    const r = reach * Math.sqrt(dice(id, 162));
    const px = x + Math.cos(turn) * r;
    const pz = z + Math.sin(turn) * r;
    const s = size * (0.35 + 0.65 * rare(id, 163));
    halo.tint(hue[0] * show, hue[1] * show, hue[2] * show);
    halo.face(px, groundY(px, pz) + s * 0.12, pz, s * 1.5, s, 0, 0);
  }
}

/** Liquid forced up through the cracks: ragged gouts up to `tall` m, lit from below as they leave the ground. */
export function gush(
  x: number,
  z: number,
  a: number,
  n: number,
  reach: number,
  tall: number,
  body: Rgb,
  light: Rgb,
  k: number,
): void {
  if (a <= 0 || a > 1.1) return;
  const { splash } = AIRBORNE;
  for (let i = 0; i < n; i++) {
    const id = i + k * 19;
    const own = a - 0.12 * dice(id, 11);
    const big = rare(id, 14);
    const u = own / (0.5 + 0.2 * dice(id, 12) + 0.25 * big);
    if (u <= 0 || u >= 1) continue;
    const turn = i * 2.4 + k;
    // the tallest rise near the middle
    const r = reach * Math.sqrt(dice(id, 13)) * (1 - 0.6 * big);
    const px = x + Math.cos(turn) * r;
    const pz = z + Math.sin(turn) * r;
    const h = tall * (0.3 + 0.7 * big);
    splash.tint(...litBy(body, light, 0.17 * Math.exp(-own * 9)));
    splash.stand(px, groundY(px, pz) - 0.12, pz, h * (1.25 - 0.3 * big), h, 0.3, id * 3.1, u);
  }
}

/** Wet spots round the blow, where the thrown drops came down. */
export function spatter(soil: Soil, x: number, z: number, reach: number, n: number, k: number): void {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + k;
    const r = reach * (0.45 + 0.55 * dice(i + k * 7, 130));
    const size = 0.2 + 0.55 * rare(i + k * 7, 131);
    soil.mark(x + Math.cos(a) * r, z + Math.sin(a) * r, 0, size, 0.5, 0.95, 0.5);
  }
}

/** Dust rolling outwards from radius `r0` by `run` m: `n` uneven columns up to `tall` m. */
export function dustRing(
  x: number,
  z: number,
  a: number,
  n: number,
  r0: number,
  run: number,
  tall: number,
  hue: Rgb,
  k: number,
): void {
  if (a <= 0 || a > 1.8) return;
  const { dust } = AIRBORNE;
  dust.tint(...hue);
  for (let i = 0; i < n; i++) {
    const id = i + k * 41;
    const turn = ((i + (dice(id, 140) - 0.5) * 1.1) / n) * TAU + k;
    const far = r0 * (0.55 + 0.5 * dice(id, 141)) + run * (1 - Math.exp(-a * 3.2)) * (0.5 + 0.5 * dice(id, 142));
    const px = x + Math.cos(turn) * far;
    const pz = z + Math.sin(turn) * far;
    const high = tall * (0.3 + 0.7 * dice(id, 143) ** 1.6) * (1 - Math.exp(-a * 6));
    const wide = high * (0.95 + 0.6 * dice(id, 145)) + a * 1.3;
    dust.stand(px, groundY(px, pz) - 0.15, pz, wide, high, 0.5, id * 1.7, a / (1 + 0.75 * dice(id, 144)));
  }
}

/** Vapour leaving the ground at uneven spots within `reach`, for `life` s. */
export function fumes(
  x: number,
  z: number,
  a: number,
  n: number,
  reach: number,
  size: number,
  life: number,
  hue: Rgb,
  k: number,
): void {
  const { mist } = AIRBORNE;
  mist.tint(...hue);
  for (let i = 0; i < n; i++) {
    const id = i + k * 61;
    const own = a - dice(id, 150) * life * 0.3;
    const u = own / (life * (0.5 + 0.2 * dice(id, 151)));
    if (u <= 0 || u >= 1) continue;
    const turn = i * 2.4 + k;
    const r = reach * Math.sqrt(dice(id, 152));
    const px = x + Math.cos(turn) * r + own * 0.22;
    const pz = z + Math.sin(turn) * r - own * 0.12;
    const s = size * (0.55 + 0.6 * dice(id, 153)) * (0.75 + 0.55 * u);
    mist.face(px, groundY(px, pz) + s * 0.24 + own * 0.5, pz, s, s * 0.82, id * 2.3, u);
  }
}
