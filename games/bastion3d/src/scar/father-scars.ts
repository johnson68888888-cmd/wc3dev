// The Mourning Father's blows: blood thrown and soaking in, bones driven up through broken earth, life drawn out of
// the ground to his ruby, and the floor that gives way under the bell. `age` is seconds from the damage tick,
// negative before.

import { Vector3 } from 'three/webgpu';
import { AIR, SCAR_LIFE, SOILS } from '../data/scars.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { clamp, dustRing, ease, fling, fumes, heave, rare, slab, spatter, spray } from './gestures.ts';
import { wring } from './souls.ts';
import { AIRBORNE, bones, SOIL, stones } from './stage.ts';

type At = { x: number; y: number; z: number };
const dir = new Vector3();

/** Blood drawn together at a hand while the cast winds up, `u` 0..1. */
export function clot(hand: At, u: number, soul: boolean, big: boolean): void {
  const { drop, halo, wisp } = AIRBORNE;
  const k = clamp(u * 3) * clamp((1 - u) * 9);
  if (k <= 0) return;
  const glow = (0.25 + 0.5 * u) * k;
  if (soul) halo.tint(0.14 * glow, 0.08 * glow, 0.4 * glow);
  else halo.tint(0.36 * glow, 0.014 * glow, 0.016 * glow);
  halo.face(hand.x, hand.y, hand.z, big ? 2.1 : 1.4, big ? 2.1 : 1.4, 0, 0);
  if (soul) wisp.tint(...AIR.soul);
  else drop.tint(...AIR.blood);
  const n = big ? 11 : 7;
  for (let i = 0; i < n; i++) {
    const id = i + Math.floor(hand.x * 3);
    const loop = (u * (1.6 + dice(i, 1)) + dice(i, 2)) % 1;
    const r = (1 - loop) * (0.5 + 0.6 * dice(i, 3)) * (big ? 1.35 : 1) + 0.05;
    const a = i * 2.4 + loop * 4.5;
    const lift = (dice(i, 4) - 0.6) * 1.5 * (1 - loop);
    dir.set(-Math.sin(a) - Math.cos(a) * 0.6, -lift, Math.cos(a) - Math.sin(a) * 0.6).normalize();
    const x = hand.x + Math.cos(a) * r;
    const y = hand.y + lift;
    const z = hand.z + Math.sin(a) * r;
    const size = (0.06 + 0.11 * rare(i, 5)) * k * Math.min(1, loop * 5);
    if (soul) wisp.along(x, y, z, 0.3, 0.75, dir, id, k * 0.55 * Math.sin(loop * Math.PI));
    else drop.along(x, y, z, size, size * 2.9, dir, id, 1);
  }
}

/** A jet of blood from a hand to the target, its head `t` 0..1 of the way there. */
export function jetOfBlood(from: At, x: number, y: number, z: number, t: number, side: number): void {
  const { drop, mist } = AIRBORNE;
  drop.tint(...AIR.blood);
  mist.tint(...AIR.gore);
  const dx = x - from.x;
  const dy = y - from.y;
  const dz = z - from.z;
  const far = Math.hypot(dx, dz) || 1;
  for (let i = 0; i < 40; i++) {
    const u = t * 1.12 - (i / 40) * 0.4 - 0.05 * dice(i, 11);
    if (u <= 0 || u >= 1) continue;
    const bow = Math.sin(Math.PI * u) * 0.75 * side + (dice(i, 12) - 0.5) * 0.36;
    const lift = Math.sin(Math.PI * u) * 0.85 + (dice(i, 13) - 0.5) * 0.3 - i * i * 0.0003;
    const px = from.x + dx * u + (dz / far) * bow;
    const pz = from.z + dz * u - (dx / far) * bow;
    const tilt = Math.cos(Math.PI * u) * 2.4;
    dir.set(dx + (dz / far) * tilt * side, dy + tilt, dz - (dx / far) * tilt * side).normalize();
    const size = (0.2 * (1 - i / 44) + 0.04) * (0.45 + 0.9 * rare(i, 14));
    drop.along(px, from.y + dy * u + lift, pz, size, size * 4 + 0.35, dir, i * 1.7, 1);
    if (i % 3 === 0) mist.face(px, from.y + dy * u + lift, pz, 1, 0.9, i, 0.35 + i * 0.02);
  }
}

/** Blood bursts on the target and soaks into the ground round it. */
export function bleed(x: number, z: number, a: number, k: number): void {
  const { splash, halo } = AIRBORNE;
  const y = groundY(x, z);
  if (a < 0.12) SOIL.gore.mark(x, z, 0, 1.05, 0.7, 0.9, 0.7);
  else if (a > 0.3 && a < 0.5) spatter(SOIL.gore, x, z, 2.3, 13, k);
  const flare = Math.exp(-a * 11);
  if (flare > 0.02) {
    halo.tint(0.3 * flare, 0.012 * flare, 0.01 * flare);
    halo.face(x, y + 1, z, 3.6, 3.2, 0, 0);
  }
  splash.tint(...AIR.blood);
  for (let i = 0; i < 6; i++) {
    const u = (a - 0.05 * dice(i + k, 21)) / (0.42 + 0.25 * dice(i + k, 22));
    if (u <= 0 || u >= 1) continue;
    const r = 0.2 + 0.6 * dice(i + k, 23);
    const h = 0.9 + 1.5 * rare(i + k, 24);
    const px = x + Math.cos(i * 2.4 + k) * r;
    const pz = z + Math.sin(i * 2.4 + k) * r;
    splash.stand(px, groundY(px, pz) - 0.08, pz, h * 1.2, h, 0.3, i * 4.1 + k, u);
  }
  spray(x, z, a, 44, 3.9, 7.2, AIR.blood, k);
  fumes(x, z, a, 5, 0.7, 1.8, 1.3, AIR.gore, k);
}

/** Bones break out along the strip towards (x, z), each with its own broken earth. `d` is the strip's length. */
export function boneRoad(x: number, z: number, yaw: number, d: number, half: number, age: number): void {
  const si = Math.sin(yaw);
  const co = Math.cos(yaw);
  const n = Math.min(34, Math.max(7, Math.ceil(d * 3)));
  stones.tint(SOILS.gore.glow);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.2 + 0.7 * dice(i, 31)) / n;
    const t = age + (1 - u) * 0.55 - 0.06 * dice(i, 32);
    if (t <= -0.02) continue;
    const off = (i & 1 ? 1 : -1) * half * (0.12 + 0.78 * dice(i, 33));
    const back = (u - 1) * d;
    const px = x + si * back + co * off;
    const pz = z + co * back - si * off;
    boneAt(px, pz, yaw, off / half, u, t, i);
  }
  if (age >= 0 && age < 0.16) {
    const steps = Math.ceil(d / 0.5);
    for (let i = 0; i <= steps; i++) {
      const back = -(i / steps) * d;
      const side = (dice(i, 34) - 0.5) * half * 0.5;
      const r = half * (0.62 + 0.32 * dice(i, 35));
      SOIL.gore.mark(x + si * back + co * side, z + co * back - si * side, 0, r, 0.72, 0.16, 0.5);
      if (i % 3 === 0) SOIL.gore.mark(x + si * back - co * side, z + co * back + si * side, 0, 0.5, 0.8, 0.95, 0.5);
    }
  }
}
function boneAt(x: number, z: number, yaw: number, side: number, u: number, t: number, i: number): void {
  const size = rare(i, 41);
  const tall = (1 + 2.3 * size + 0.5 * u) * (1 - 0.25 * Math.abs(side));
  const sink = ease(clamp((t - 1.5 - 0.5 * dice(i, 42)) / 1));
  const up = heave(clamp(t / (0.13 + 0.06 * size))) * (1 - sink);
  const y = groundY(x, z);
  const turn = yaw + (side > 0 ? Math.PI : 0) + (dice(i, 43) - 0.5) * 1.7;
  const lean = (0.1 + 0.4 * dice(i, 44)) * (side > 0 ? -1 : 1);
  const tilt = (dice(i, 45) - 0.35) * 0.6;
  bones.push(x, y - 0.25, z, 0.24 + 0.24 * size + 0.05 * u, tall * up, turn, tilt, lean, 0.2 + 0.5 * dice(i, 46));
  // smaller ribs break out beside the great ones
  if (size > 0.3) {
    const a = i * 2.4;
    const px = x + Math.cos(a) * 0.36;
    const pz = z + Math.sin(a) * 0.36;
    bones.push(px, groundY(px, pz) - 0.2, pz, 0.17, tall * 0.5 * up, turn + 1.1, -tilt, lean * 1.5, 0.6);
  }
  for (let j = 0; j < 2; j++) {
    const a = i * 2.4 + j * 2.9;
    const big = 0.24 + 0.42 * dice(i * 2 + j, 47);
    const px = x + Math.sin(a) * 0.36;
    const pz = z + Math.cos(a) * 0.36;
    slab(px, pz, a, big, big * 0.8, up, 0.75, 0.5 * Math.exp(-t), i * 2 + j);
  }
  if (i % 3 === 0) {
    spray(x, z, t, 9, 1.9, 5.8, AIR.blood, i);
    fling(x, z, t, 3, 0.24, 1.7, 5, i);
  }
  if (i % 2 || t <= 0) return;
  const { dust } = AIRBORNE;
  dust.tint(...AIR.earth);
  const high = (1 + 1.1 * dice(i, 48)) * (1 - Math.exp(-t * 6));
  dust.stand(x, y - 0.1, z, high + t * 0.7, high, 0.5, i * 2.3, t / 1.1);
}

/** Souls are wrung from the ground round the target and flow to the ruby; `u` 0..1 to the blow. */
export function harvest(x: number, z: number, reach: number, u: number, ruby: At): void {
  SOIL.barren.warn(x, z, reach, u);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const r = reach * Math.sqrt(0.06 + 0.9 * dice(i, 51));
    const px = x + Math.sin(a) * r;
    const pz = z + Math.cos(a) * r;
    const t = u * 1.75 - 0.12 - 0.72 * dice(i, 52);
    wring(px, groundY(px, pz), pz, ruby.x, ruby.y, ruby.z, t, 1.1, 0.8 + 0.5 * dice(i, 53), i);
  }
  fumes(x, z, u * 1.3, 9, reach * 0.85, 1.8, 1.9, AIR.shade, 3);
}
/** What the harvest leaves: the last breath rises and the ground stays grey. */
export function withered(x: number, z: number, reach: number, a: number, k: number): void {
  if (a < 0.2) SOIL.barren.mark(x, z, 0, reach * 0.97, 0.95 - a, 0, 0.6);
  const { halo } = AIRBORNE;
  const flare = Math.exp(-a * 8);
  if (flare > 0.02) {
    halo.tint(0.2 * flare, 0.11 * flare, 0.55 * flare);
    halo.face(x, groundY(x, z) + 0.9, z, 5, 3.6, 0, 0);
  }
  stones.tint(SOILS.barren.glow);
  for (let i = 0; i < 13; i++) {
    const turn = i * 2.4 + k;
    const r = reach * (0.25 + 0.65 * dice(i + k, 61));
    const px = x + Math.sin(turn) * r;
    const pz = z + Math.cos(turn) * r;
    const size = rare(i + k, 62);
    const up = heave(clamp((a - 0.04 * r) / 0.2)) * (1 - ease(clamp((a - 1.6) / 1)));
    slab(px, pz, turn, 0.25 + 0.6 * size, 0.2 + 0.4 * size, up, 0.5, 0.7 * Math.exp(-a * 1.3), i + k);
    const g = groundY(px, pz);
    if (i < 5)
      wring(px, g, pz, px * 0.7 + x * 0.3, g + 2.8, pz * 0.7 + z * 0.3, a * 0.6 - 0.3 * dice(i, 63), 0.75, 1, i);
  }
  dustRing(x, z, a, 8, reach * 0.8, 0.9, 1.6, AIR.ash, k);
  fumes(x, z, a, 8, reach * 0.8, 2, SCAR_LIFE.verse - 0.6, AIR.shade, k);
}

/** The bell: the floor under the dial gives way to its edge and stays broken. */
export function tolled(x: number, z: number, reach: number, a: number, k: number): void {
  const front = reach * Math.min(1, a / 0.15);
  if (a < 0.24) {
    SOIL.gore.mark(x, z, 0, front * 0.97, 1, 0.12);
    SOIL.gore.mark(x, z, 0, front * 0.3, 1, 0.85);
  }
  const { halo } = AIRBORNE;
  const flare = Math.exp(-a * 7);
  if (flare > 0.02) {
    halo.tint(0.8 * flare, 0.1 * flare, 0.06 * flare);
    halo.face(x, groundY(x, z) + 1, z, 9, 6, 0, 0);
  }
  const sunk = ease(clamp((a - 1.8) / 1));
  stones.tint(SOILS.gore.glow);
  for (let i = 0; i < 58; i++) {
    const id = i + k * 67;
    const turn = i * 2.39996 + dice(id, 71) * 0.7;
    const r = reach * Math.min(0.94, 0.16 + 0.84 * Math.sqrt((i + dice(id, 72)) / 58));
    const own = a - (r / reach) * 0.15 - 0.04 * dice(id, 73);
    const size = rare(id, 74);
    const up = heave(clamp(own / 0.17)) * (1 - sunk);
    const px = x + Math.sin(turn) * r;
    const pz = z + Math.cos(turn) * r;
    const heat = 0.95 * Math.exp(-Math.max(0, own) * 1.2);
    slab(px, pz, turn, 0.24 + 1.2 * size, 0.28 + 1.25 * size, up, 0.35 + 0.7 * dice(id, 75), heat, id);
  }
  fling(x, z, a, 32, 0.5, 5.4, 9, k);
  spray(x, z, a, 40, 4.6, 8.4, AIR.blood, k);
  dustRing(x, z, a, 15, reach * 0.85, 2.6, 3, AIR.ash, k);
  fumes(x, z, a - 0.3, 11, reach * 0.85, 2.4, SCAR_LIFE.verse - 0.4, AIR.gore, k);
}
