// Mourning magic. Live joints gather the spell. Impacts stay where damage was applied, even on a killing blow.
import { CANTICLE as C, FATHER, LAMENTS, type Lament } from '../data/father.ts';
import { FATHER_SOCKETS } from '../render/father-pose.ts';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { groundY } from '../world/heights.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { eject, helix } from './ritual-motion.ts';
import { ribbonPoint } from './strike-batch.ts';

const blood = [2.58, 0.017, 0.036] as const;
const ghost = [0.63, 0.088, 2.37] as const;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const hits = Array.from({ length: 4 }, () => ({ x: 0, z: 0, dist: 0, yaw: 0, key: 0, at: -5 }));
let next = 0;
export function clearVerses(): void {
  for (const h of hits) h.at = -5;
  next = 0;
}
export function keepVerse(x: number, yaw: number, z: number, d: number, key: number): void {
  if (!inView(x, z, 12)) return;
  const h = hits[next];
  next = (next + 1) % hits.length;
  h.x = x;
  h.z = z;
  h.yaw = yaw;
  h.dist = d;
  h.key = key;
  h.at = G.time;
}
function stream(
  x: number,
  y: number,
  z: number,
  tx: number,
  ty: number,
  tz: number,
  phase: number,
  offset: number,
  soul: boolean,
): void {
  const yaw = Math.atan2(tx - x, tz - z);
  const co = Math.cos(yaw);
  const si = Math.sin(yaw);
  for (let j = 0; j <= 24; j++) {
    const k = j / 24;
    const u = clamp(phase * 1.45 - k * 0.52);
    const a = 8 * u + offset;
    const curl = Math.sin(Math.PI * u) * (soul ? 1.24 : 0.49);
    const dx = curl * Math.cos(a);
    const px = x + (tx - x) * u + dx * co;
    const py = y + (ty - y) * u + curl * (1.09 + Math.sin(a));
    const pz = z + (tz - z) * u - dx * si;
    const width = (soul ? 0.094 : 0.073) * (1 - k);
    ribbonPoint(j === 0, px, py, pz, width * co, width, -width * si, soul ? ghost : blood, 1 - k);
    if (!j) RITE.star.face(px, py, pz, soul ? 0.44 : 0.235, 0.87, soul ? TONE.soul : TONE.ichor);
  }
}

// Two offset rows emerge in sequence. Their hooked ends lean over the strip that takes damage.
function corridor(x: number, z: number, yaw: number, d: number, age: number): void {
  const si = Math.sin(yaw);
  const co = Math.cos(yaw);
  const n = Math.max(3, Math.ceil(d / 0.94));
  for (let i = 0; i < n; i++) {
    const u = (i + 1) / n;
    const t = age + (1 - u) * 0.55;
    const h = clamp((t + 0.16) / 0.16) ** 2 * clamp((0.92 - t) / 0.55);
    if (!h) continue;
    for (let s = -1; s <= 1; s += 2) {
      const a = (u - 1) * d;
      const off = s * (0.74 + 0.13 * Math.sin(i * 4.67));
      const tx = x + si * a + co * off;
      const tz = z + co * a - si * off;
      const y = groundY(tx, tz);
      const r = 0.18 + 0.13 * u;
      const height = h * (1.04 + u * 1.43 + 0.36 * Math.cos(i * 3.9 + s));
      RITE.fang.stand(tx, y - 0.16, tz, r, height, 0.95 * h, TONE.ichor, yaw + (s > 0 ? Math.PI : 0), s * 0.37, 0.14);
      RITE.star.face(tx, y + 0.2, tz, 0.64, h * 0.52, TONE.ichor);
    }
  }
}
function tithe(x: number, z: number, progress: number): void {
  const chest = FATHER_SOCKETS[2];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996;
    const r = 1.1 + (i % 3) * 0.62;
    const px = x + Math.sin(a) * r;
    const pz = z + Math.cos(a) * r;
    const q = clamp(progress * 1.43 - i * 0.077);
    if (q > 0 && q < 1) stream(px, groundY(px, pz) + 0.1, pz, chest.x, chest.y, chest.z, q, a, true);
  }
}
function cathedral(x: number, z: number, yaw: number, age: number): void {
  const y = groundY(x, z);
  const rise = clamp((age + 1.42) * 1.15);
  const fall = clamp((1.21 - age) / 0.97);
  const energy = rise * fall;
  if (!energy) return;
  const slam = clamp((age + 0.19) * 5.27) ** 2;
  const radius = LAMENTS[C.knell].radius;
  const phase = G.time * 1.3;
  const si = Math.sin(yaw);
  const co = Math.cos(yaw);
  const heat = clamp(1 - Math.abs(age) * 3.18);
  const size = (3.02 + 1.58 * slam) * Math.sqrt(energy);
  RITE.veil.face(x, y + (3.65 + 0.45 * heat) * energy, z, size, energy * (0.27 + heat * 0.73), TONE.ichor);
  for (let j = 0; j < 6; j++) {
    const along = (j / 5 - 0.5) * radius * 1.58;
    const step = clamp((age + 1.34 - 0.109 * j) * 2.75) * fall;
    const r = (0.78 + 0.19 * Math.sin(0.21 + j * 0.62)) * radius;
    const h = (3.34 + 2.98 * Math.sin(j * 0.628)) * step;
    if (!h) continue;
    for (let s = -1; s <= 1; s += 2) {
      const px = x + si * along + co * r * s;
      const pz = z + co * along - si * r * s;
      const py = groundY(px, pz);
      const facing = yaw + (s > 0 ? Math.PI : 0);
      const tilt = 0.18 - 0.56 * slam;
      RITE.fang.stand(px, py - 0.09, pz, 0.54, h, step, TONE.ichor, facing, 0, tilt);
      RITE.fang.stand(px, py - 0.15, pz, 0.28, h * 0.62, step * 0.83, TONE.ichor, facing, 0.24, tilt + 0.25);
      const v = 0.55 + 0.3 * Math.cos(phase * 7 + j);
      RITE.star.face(px, py + 0.28, pz, 1.2, v * step, TONE.ichor);
    }
  }
  for (let side = 0; side < 3; side++)
    helix(
      x,
      y + 0.18,
      z,
      phase + side * 2.094,
      radius * 0.91 * energy,
      6.81 * energy,
      2.87,
      0.098,
      blood,
      energy * 0.86,
    );
  RITE.column.link(x, y, z, x, y + 11, z, 0.83 + 1.7 * heat, heat, TONE.ichor);
  RITE.star.face(x, y + 1.38, z, 3.63, heat, TONE.sun);
}
function charge(skill: Lament, u: number): void {
  const burst = clamp((1 - u) * 4);
  const big = skill.key === C.knell;
  for (let i = 0; i < 2; i++) {
    const hand = FATHER_SOCKETS[i];
    const wing = FATHER_SOCKETS[i + 3];
    const hue = skill.key === C.harvest ? TONE.soul : TONE.ichor;
    const gain = (0.26 + 0.74 * u) * burst;
    RITE.star.face(hand.x, hand.y, hand.z, big ? 0.88 : 0.53, gain, hue);
    if (!big) continue;
    const s = i === 0 ? -1 : 1;
    for (let j = 0; j < 6; j++) {
      const angle = s * (0.48 + j * 0.255);
      const r = 1.91 * gain;
      RITE.fang.stand(
        wing.x,
        wing.y,
        wing.z,
        0.126,
        r * (1 + j * 0.07),
        gain,
        TONE.ichor,
        G.time * 0.67,
        s * 0.21,
        angle,
      );
    }
  }
}
export function fatherCast(skill: Lament, phase: number, x: number, z: number, tx: number, tz: number): void {
  const u = clamp(phase / FATHER.contact);
  const yaw = Math.atan2(tx - x, tz - z);
  const d = Math.hypot(tx - x, tz - z);
  const age = Math.min(0, (phase - FATHER.contact) * skill.seconds);
  charge(skill, u);
  if (skill.key === C.ribs) corridor(tx, tz, yaw, d, age);
  else if (skill.key === C.harvest) tithe(tx, tz, u);
  else if (skill.key === C.knell) cathedral(tx, tz, yaw, age);
  else if (u > 0.48)
    for (let j = 0; j < 2; j++) {
      const hand = FATHER_SOCKETS[j];
      stream(hand.x, hand.y, hand.z, tx, groundY(tx, tz) + 1, tz, clamp((u - 0.48) / 0.52), Math.PI * j, false);
    }
}
export function drawVerses(alpha: number): void {
  for (const h of hits) {
    const age = G.time + alpha / SIM_HZ - h.at;
    if (age > 1.22 || age < 0) continue;
    afterCast(h, age);
  }
}
function afterCast(h: (typeof hits)[number], age: number): void {
  const { x, z, key } = h;
  const soul = key === C.harvest;
  const y = groundY(x, z);
  if (key === C.knell) cathedral(x, z, h.yaw, age);
  if (key === C.ribs) corridor(x, z, h.yaw, h.dist, age);
  const big = key === C.knell;
  const t = age / (big ? 1.12 : 0.46);
  if (t >= 1) return;
  const r = big ? 4.08 : soul ? 2.71 : 1.36;
  const hue = soul ? TONE.soul : TONE.ichor;
  RITE.star.face(x, y + 1, z, big ? 2.6 : 1.24, (1 - t) ** 3, hue);
  eject(x, z, r, t, hue, big ? 37 : 11, big ? 3.2 : 1.58);
  if (big) {
    for (let j = 0; j < 16; j++) {
      const a = j * 2.39996;
      const d = r * t * (0.34 + (0.76 * (j % 5)) / 4);
      const w = 0.14 * (1 - t);
      RITE.fang.stand(
        x + Math.sin(a) * d,
        y + 4 * t * (1 - t) * (1.4 + (j % 5)),
        z + Math.cos(a) * d,
        w,
        w * 5.2,
        1 - t,
        hue,
        a,
        a + t * 6,
      );
    }
  }
}
