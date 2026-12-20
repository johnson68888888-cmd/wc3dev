// Mourning magic. Live joints gather the spell. Impacts stay where damage was applied, even on a killing blow.
import { fatherGate } from '../boss/boss-waves.ts';
import { queuedFather } from '../boss/hell.ts';
import { CANTICLE as C, FATHER, HELL_FATHER, LAMENTS, type Lament, TIME_BREAK } from '../data/father.ts';
import { SCAR_LIFE } from '../data/scars.ts';
import { FATHER_RUBY, FATHER_SOCKETS } from '../render/father-pose.ts';
import { inView } from '../render/in-view.ts';
import { bleed, boneRoad, clot, harvest, jetOfBlood, tolled, withered } from '../scar/father-scars.ts';
import { SOIL } from '../scar/stage.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { inSight } from '../world/vision.ts';
import { midnight, resetMidnight } from './father-midnight.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';
import { ribbonPoint } from './strike-batch.ts';

const blood = [2.58, 0.017, 0.036] as const;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const hits = Array.from({ length: 8 }, () => ({ x: 0, z: 0, dist: 0, yaw: 0, key: 0, at: -5 }));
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
): void {
  const yaw = Math.atan2(tx - x, tz - z);
  const co = Math.cos(yaw);
  const si = Math.sin(yaw);
  for (let j = 0; j <= 24; j++) {
    const k = j / 24;
    const u = clamp(phase * 1.45 - k * 0.52);
    const a = 8 * u + offset;
    const curl = Math.sin(Math.PI * u) * 0.49;
    const dx = curl * Math.cos(a);
    const px = x + (tx - x) * u + dx * co;
    const py = y + (ty - y) * u + curl * (1.09 + Math.sin(a));
    const pz = z + (tz - z) * u - dx * si;
    const width = 0.174 * (1 - k);
    ribbonPoint(j === 0, px, py, pz, width * co, width, -width * si, blood, 1 - k);
    if (!j) RITE.star.face(px, py, pz, 0.235, 0.87, TONE.ichor);
  }
}

export function fatherCast(skill: Lament, phase: number, x: number, z: number, tx: number, tz: number): void {
  const u = clamp(phase / FATHER.contact);
  const yaw = Math.atan2(tx - x, tz - z);
  const d = Math.hypot(tx - x, tz - z);
  const age = Math.min(-0.001, (phase - FATHER.contact) * skill.seconds);
  const soul = skill.key === C.harvest;
  for (const hand of FATHER_SOCKETS) clot(hand, u, soul, skill.key === C.knell);
  if (skill.key === C.ribs) {
    SOIL.gore.warn((x + tx) / 2, (z + tz) / 2, skill.radius, u, 0, d / 2, yaw);
    boneRoad(tx, tz, yaw, d, skill.radius, age);
  } else if (soul) harvest(tx, tz, skill.radius, u, FATHER_RUBY);
  else if (skill.key === C.knell) {
    SOIL.gore.warn(tx, tz, skill.radius, 1 + age / TIME_BREAK.gather);
    midnight(tx, tz, yaw, age);
  } else if (u > 0.68)
    for (let j = 0; j < 2; j++)
      jetOfBlood(FATHER_SOCKETS[j], tx, groundY(tx, tz) + 1, tz, (u - 0.68) / 0.32, j ? 1 : -1);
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
    stream(px, y + 0.2, pz, x, centre, z, rise, a);
    RITE.weight.stand(px, y + 0.21 + rise * 0.9, pz, 0.085 * heat, 0.57 * heat, rise, TONE.gilt, a, -0.33, 0);
    RITE.star.face(px, y + 0.23 + rise * 0.9, pz, 0.27 * heat, rise, TONE.ichor);
  }
}
export function drawVerses(alpha: number): void {
  arrival(alpha);
  for (const h of hits) {
    const age = G.time + alpha / SIM_HZ - h.at;
    if (age > SCAR_LIFE.verse || age < 0) continue;
    afterCast(h, age);
  }
}
function afterCast({ x, z, yaw, dist, key }: (typeof hits)[number], age: number): void {
  const reach = LAMENTS[key].radius;
  const seed = Math.abs(Math.round(x * 7 + z * 13)) % 89;
  if (key === C.ribs) boneRoad(x, z, yaw, dist, reach, age);
  else if (key === C.harvest) withered(x, z, reach, age, seed);
  else if (key === C.knell) {
    midnight(x, z, yaw, age);
    tolled(x, z, reach, age, seed);
  } else bleed(x, z, age, seed);
}
