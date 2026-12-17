// Mourning magic. Live joints gather the spell. Impacts stay where damage was applied, even on a killing blow.
import { fatherGate } from '../boss/boss-waves.ts';
import { queuedFather } from '../boss/hell.ts';
import { CANTICLE as C, FATHER, HELL_FATHER, type Lament } from '../data/father.ts';
import { FATHER_RUBY, FATHER_SOCKETS } from '../render/father-pose.ts';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { inSight } from '../world/vision.ts';
import { midnight, resetMidnight } from './father-midnight.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { CHAR, eject, fork, helix } from './ritual-motion.ts';
import { ribbonPoint } from './strike-batch.ts';

const blood = [2.58, 0.017, 0.036] as const;
const ghost = [0.63, 0.088, 2.37] as const;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const hits = Array.from({ length: 4 }, () => ({ x: 0, z: 0, dist: 0, yaw: 0, key: 0, at: -5 }));
let next = 0;
export function clearVerses(): void {
  for (const h of hits) h.at = -5;
  next = 0;
  resetMidnight();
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
    const width = (soul ? 0.137 : 0.174) * (1 - k);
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
      const height = h * (1.16 + u * 1.92 + 0.53 * Math.cos(i * 3.9 + s));
      RITE.rock.stand(tx, y - 0.16, tz, 0.47 * h, 0.89 * h, h, TONE.ichor, yaw, -0.55, s * 0.38);
      if (t > 0 && t < 0.47) eject(tx, tz, 0.74, t / 0.47, TONE.sun, 3, 1.38);
      RITE.fang.stand(tx, y - 0.16, tz, r, height, 0.95 * h, TONE.ichor, yaw + (s > 0 ? Math.PI : 0), s * 0.37, 0.14);
      RITE.star.face(tx, y + 0.2, tz, 0.64, h * 0.52, TONE.ichor);
    }
  }
}
function tithe(x: number, z: number, progress: number): void {
  const ruby = FATHER_RUBY;
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996;
    const r = 1.1 + (i % 3) * 0.62;
    const px = x + Math.sin(a) * r;
    const pz = z + Math.cos(a) * r;
    const q = clamp((progress - 0.25) * 1.95 - i * 0.087);
    const y = groundY(px, pz);
    const k = Math.sin(progress * Math.PI);
    RITE.fang.stand(px, y, pz, 0.14 * k, k * (1.17 + 0.55 * Math.sin(a * 38)), k, TONE.gilt, a, -0.53);
    if (q > 0 && q < 1) RITE.star.face(px, y + 0.4, pz, 0.64, 1 - q, TONE.soul);
    if (q > 0 && q < 1) stream(px, groundY(px, pz) + 0.1, pz, ruby.x, ruby.y, ruby.z, q, a, true);
  }
}
function charge(skill: Lament, u: number): void {
  const burst = clamp((1 - u) * 7);
  const big = skill.key === C.knell;
  for (let i = 0; i < 2; i++) {
    const hand = FATHER_SOCKETS[i];
    const hue = skill.key === C.harvest ? TONE.soul : TONE.ichor;
    const gain = (0.21 + 0.79 * u) * burst;
    RITE.star.face(hand.x, hand.y, hand.z, big ? 0.87 : 0.54, gain, hue);
    if (big || skill.key === C.bolt)
      helix(hand.x, hand.y - 0.25, hand.z, (i ? 1 : -1) * u * 11, 0.46 * gain, 0.64, 4.58, 0.038, blood, gain);
  }
}
export function fatherCast(skill: Lament, phase: number, x: number, z: number, tx: number, tz: number): void {
  const u = clamp(phase / FATHER.contact);
  const yaw = Math.atan2(tx - x, tz - z);
  const d = Math.hypot(tx - x, tz - z);
  const age = Math.min(-0.001, (phase - FATHER.contact) * skill.seconds);
  charge(skill, u);
  if (skill.key === C.ribs) corridor(tx, tz, yaw, d, age);
  else if (skill.key === C.harvest) {
    tithe(tx, tz, u);
    const k = Math.sin(u * Math.PI);
    RITE.globe.face(tx, groundY(tx, tz) + 1.76, tz, 2.09 * k, 0.68 * k, TONE.soul);
    helix(tx, groundY(tx, tz) + 0.19, tz, 10 * u, skill.radius * k, 3.4, 6.28, 0.092, ghost, k);
  } else if (skill.key === C.knell) midnight(tx, tz, yaw, age);
  else if (u > 0.68)
    for (let j = 0; j < 2; j++) {
      const hand = FATHER_SOCKETS[j];
      if (u > 0.89) {
        const k = (u - 0.89) / 0.11;
        fork(hand.x, hand.y, hand.z, tx, groundY(tx, tz) + 1, tz, j, 0.046, j ? CHAR.gold : blood, k);
      }
      stream(hand.x, hand.y, hand.z, tx, groundY(tx, tz) + 1, tz, clamp((u - 0.68) / 0.32), Math.PI * j, false);
    }
}
// The final wave's saved queue entry drives the dial and six strands over the arrival lane.
function arrival(alpha: number): void {
  const q = queuedFather();
  if (!q) return;
  const c = fatherGate(q.side);
  if (c < 0) return;
  const x = cellX(c);
  const z = cellZ(c);
  if (!inView(x, z, 9) || !inSight(x, z)) return;
  const t = clamp(1 - (q.t - G.time - alpha / SIM_HZ) / HELL_FATHER.delay);
  const y = groundY(x, z);
  const lift = clamp((t - 0.17) / 0.62);
  const collapse = clamp((t - 0.88) / 0.12) ** 2;
  const heat = lift * (1 - collapse);
  if (heat < 0.001) return;
  const centre = y + 0.4 + lift * (3.3 - 0.42 * collapse);
  const radius = (1 + lift * 1.61) * (1 - collapse);
  RITE.veil.face(x, centre, z, radius, heat, 0.001 + 12 * (1 - t) ** 2);
  RITE.globe.face(x, centre, z, radius * 0.38, heat, TONE.ichor);
  RITE.star.face(x, centre, z, 0.68 * lift + 1.6 * collapse, heat, TONE.sun);
  RITE.column.link(x, y, z, x, centre + 0.45, z, 0.32 + 0.87 * collapse, heat, TONE.ichor);
  for (let j = 0; j < 6; j++) {
    const a = (j * Math.PI) / 3 + t * 4.6;
    const r = (2.8 + 0.34 * (j % 2)) * (1 - collapse);
    const s = Math.sin(a);
    const c = Math.cos(a);
    const px = x + s * r;
    const pz = z + c * r;
    const rise = clamp(lift * 2.2 - j * 0.217);
    if (!rise) continue;
    stream(px, y + 0.2, pz, x, centre, z, rise, a, false);
    RITE.weight.stand(px, y + 0.21 + rise * 0.9, pz, 0.085 * heat, 0.57 * heat, rise, TONE.gilt, a, -0.33, 0);
    RITE.star.face(px, y + 0.23 + rise * 0.9, pz, 0.27 * heat, rise, TONE.ichor);
  }
}
export function drawVerses(alpha: number): void {
  arrival(alpha);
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
  if (key === C.knell) midnight(x, z, h.yaw, age);
  if (key === C.ribs) corridor(x, z, h.yaw, h.dist, age);
  finishSpell(h, age, y);
  const big = key === C.knell;
  const t = age / (big ? 1.12 : 0.46);
  if (t >= 1) return;
  const r = big ? 4.08 : soul ? 2.71 : 1.36;
  const hue = soul ? TONE.soul : TONE.ichor;
  RITE.star.face(x, y + 1, z, big ? 2.6 : 1.24, (1 - t) ** 3, hue);
  eject(x, z, r, t, hue, big ? 37 : 11, big ? 3.2 : 1.58);
}
function finishSpell(h: (typeof hits)[number], age: number, y: number): void {
  const { x, z, key } = h;
  const soul = key === C.harvest;
  if (key === C.bolt && age < 0.24) {
    const heat = 1 - age / 0.24;
    for (let i = -1; i <= 1; i += 2) {
      const dx = 1.63 * Math.cos(h.yaw) * i;
      const dz = -1.63 * Math.sin(h.yaw) * i;
      RITE.column.link(x - dx, y - 0.4, z - dz, x + dx, y + 2.98, z + dz, 0.47 * heat, heat, TONE.ichor);
    }
  }
  if (soul && age < 0.5) {
    const pulse = 1 - age / 0.5;
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.39;
      const px = x + Math.cos(angle) * 1.89 * pulse;
      const pz = z + Math.sin(angle) * 1.89 * pulse;
      RITE.column.link(px, y, pz, x, y + 3.4, z, 0.62 * pulse, pulse, TONE.soul);
    }
  }
}
