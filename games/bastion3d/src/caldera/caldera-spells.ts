// The three casts, in metres round the mountain lord. Every piece is placed from the cast's own age, so pausing,
// looping and dragging backwards agree; what it does to the ground is left in the heat field and cools there.
import * as T from 'three/webgpu';
import { BOLIDE, CAST_TIME, landing, MOUNTAIN_LORD, NOVA, RIFT, type Spell, TARGETS } from '../data/caldera.ts';
import { dice } from '../fx/cards.ts';
import type { CalderaFire } from './caldera-fire.ts';
import { BLAST_REACH, CRATER_REACH, RIFT_AREA } from './caldera-marks.ts';

const S = MOUNTAIN_LORD.sc;
const G = 15;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);
/** Snaps up, overshoots and settles at 1. */
const heave = (v: number) => (v >= 1 ? 1 : v <= 0 ? 0 : 1 + 2.2 * (v - 1) ** 3 + 1.2 * (v - 1) ** 2);

/** Bolides come in along this line (per metre of height, boss-local). */
const SLANT = { x: 0.33, z: -0.156, high: 1.95 * S };
/** Slabs sink back before the next clip starts. */
const SINK = { from: 0.8, over: 0.16 };

/** Loose rock thrown from (x, z): `size` metres at most, up to `lift` and `out` m/s. It lands, rolls out and sinks. */
function throwRock(f: CalderaFire, x: number, z: number, a: number, n: number, size: number, out: number, k: number) {
  if (a <= 0 || a > 1.7) return;
  for (let i = 0; i < n; i++) {
    const turn = i * 2.4 + k;
    const speed = out * (0.35 + 0.65 * dice(i + k * 31, 11));
    const lift = 4.6 + 5.4 * dice(i + k * 31, 12);
    const air = (2 * lift) / G;
    const t = Math.min(a, air);
    const roll = Math.min(0.3, Math.max(0, a - air)) * 0.5;
    const p = f.at(x + Math.cos(turn) * speed * (t + roll), z + Math.sin(turn) * speed * (t + roll));
    const s = size * (0.3 + 0.7 * dice(i + k * 31, 13) ** 2) * (1 - ease(clamp((a - 1.15) / 0.5)));
    const spin = t * (5 + 6 * dice(i, 14));
    f.rock.push(p.x, p.y + lift * t - 0.5 * G * t * t, p.z, s, s, s, turn, spin, spin * 0.7, 1 - a * 0.8);
  }
}

/** Sparks from the same place, faster and lighter than the rock. */
function throwSparks(f: CalderaFire, x: number, z: number, a: number, n: number, out: number, k: number) {
  if (a <= 0 || a > 1.1) return;
  for (let i = 0; i < n; i++) {
    const turn = i * 2.4 + k;
    const life = 0.45 + 0.6 * dice(i + k * 17, 21);
    if (a > life) continue;
    const r = out * (0.3 + 0.7 * dice(i + k * 17, 22)) * a * (1 - 0.35 * a);
    const h = (5 + 8 * dice(i + k * 17, 23)) * a - 0.5 * G * a * a;
    const p = f.at(x + Math.cos(turn) * r, z + Math.sin(turn) * r);
    f.spark(p.x, p.y + Math.max(0.05, h), p.z, 0.1, 4 * (1 - a / life), 0.75 - a * 0.5, 1.6);
  }
}

// ── Fissure: the floor splits from the fist outwards; slabs heave up on both lips of a molten cut ──

function slabs(f: CalderaFire, age: number, phase: number) {
  const down = ease(clamp((phase - SINK.from) / SINK.over));
  for (let i = 0; i < 52; i++) {
    const side = i & 1 ? 1 : -1;
    const row = (i >> 1) % 13;
    const outer = i >= 26;
    const at = (row + 0.25 + 0.6 * dice(i, 31)) / 13.4;
    const a = age - at * RIFT.travel * CAST_TIME.Fissure;
    if (a <= 0) continue;
    const big = outer ? 0.55 : 1;
    const high = (0.8 + 1.7 * dice(i, 32) ** 1.5) * big;
    const rise = heave(clamp(a / 0.2)) * (1 - down);
    const off = side * (outer ? 1.34 + 0.4 * dice(i, 33) : 0.66 + 0.34 * dice(i, 33));
    const p = f.at(RIFT_AREA.x + off, RIFT_AREA.z + at * RIFT_AREA.long);
    const lean = -side * (0.36 + 0.5 * dice(i, 34)) * rise;
    const yaw = f.yaw + (dice(i, 35) - 0.5) * 1.5;
    const wide = (0.8 + 0.9 * dice(i, 36)) * big;
    const heat = 0.95 * Math.exp(-a * 1.1);
    const y = p.y - high * 0.62 + high * 0.92 * rise;
    f.rock.push(p.x, y, p.z, wide * 0.62, high * 2, wide * 1.15, yaw, (dice(i, 37) - 0.5) * 0.9, lean, heat);
  }
}

function riftFire(f: CalderaFire, age: number, phase: number) {
  const fade = 1 - clamp((phase - 0.74) / 0.22);
  for (let i = 0; i < 46; i++) {
    const at = (i + dice(i, 41)) / 46;
    const a = age - at * RIFT.travel * CAST_TIME.Fissure;
    if (a <= 0) continue;
    const burst = 3.1 * Math.exp(-a * 4.4) * clamp(a * 16);
    const gust = 0.8 + 0.2 * Math.sin(age * 13 + i * 3);
    const h = (burst * (0.4 + 0.6 * dice(i, 42)) + 1.05 * dice(i, 43) + 0.2) * gust * fade;
    const p = f.at(RIFT_AREA.x + (dice(i, 44) - 0.5) * 0.85, RIFT_AREA.z + at * RIFT_AREA.long);
    const heat = 0.35 + 0.4 * Math.exp(-a * 3);
    if (h > 1.5) f.flame(p.x, p.y - 0.1, p.z, h, 0.5 + h * 0.42, i * 3.1, heat);
    else f.hearth(p.x, p.y - 0.2, p.z, h * 1.4, 0.9 + h * 0.5, i * 3.1, heat);
    if (i % 4 === 0) f.smoke(p.x, p.y + 1 + a * 2.1, p.z, 1.3 + a * 1.5, i, a / 1.7);
    if (i % 5 === 0) {
      f.plume(p.x, p.y, p.z, 1.6 + 2.2 * clamp(a * 4), 1.7, i * 1.7, a / 0.8);
      const x = RIFT_AREA.x + (dice(i, 45) - 0.5) * 0.8;
      throwRock(f, x, RIFT_AREA.z + at * RIFT_AREA.long, a, 3, 0.42, 2.6, i);
      throwSparks(f, x, RIFT_AREA.z + at * RIFT_AREA.long, a, 7, 3.4, i);
    }
  }
}

// ── Barrage: lumps of burning mountain fall in on a slant ──

const trail = new T.Vector3();

function bolide(f: CalderaFire, x: number, z: number, fall: number, k: number) {
  const h = SLANT.high * (1 - fall * fall);
  const p = f.at(x, z);
  const c = Math.cos(f.yaw);
  const s = Math.sin(f.yaw);
  trail.set(SLANT.x * c + SLANT.z * s, 1, SLANT.z * c - SLANT.x * s);
  const px = p.x + trail.x * h;
  const py = p.y + 0.4 + h;
  const pz = p.z + trail.z * h;
  trail.normalize();
  f.rock.fall.value.copy(trail).negate();
  const spin = fall * 4 + k;
  f.rock.push(px, py, pz, 1.35, 1.75, 1.25, spin, spin * 1.3, k, 1.75);
  f.rock.push(px + 0.2, py + 0.14, pz - 0.1, 1.05, 1.2, 1.3, spin + 2, k - spin, spin, 1.5);
  // flames wrap the stone and stream back up the way it came
  for (let i = 0; i < 9; i++) {
    const back = i < 3 ? -0.75 : (i - 3) * 0.55;
    const a = i * 2.4 + k;
    const r = i < 3 ? 0.12 : 0.34;
    const long = (i < 3 ? 3.4 : 2.5) * (0.8 + 0.2 * Math.sin(fall * 40 + i * 2));
    const x0 = px + trail.x * back + Math.cos(a) * r;
    const z0 = pz + trail.z * back + Math.sin(a) * r;
    f.flame(x0, py + trail.y * back, z0, long, 1.5 - i * 0.07, a * 3, i < 3 ? 0.95 : 0.55, trail);
  }
  f.spark(px, py, pz, 4.4, 0.42, 0.2);
  // soot and sparks stay where they were shed while the stone falls on
  for (let i = 0; i < 16; i++) {
    const was = (i + 0.5) / 16;
    const a = (fall - was) * BOLIDE.fall * CAST_TIME.Barrage;
    if (a <= 0) continue;
    const y = SLANT.high * (1 - was * was) + 0.6;
    const q = y / trail.y;
    const wx = p.x + trail.x * q + (dice(i, 51) - 0.5) * 0.5;
    const wz = p.z + trail.z * q + (dice(i, 52) - 0.5) * 0.5;
    f.smoke(wx, p.y + y + a * 0.7, wz, 0.9 + a * 2.4, i + k * 7, a / 0.95);
    f.spark(wx, p.y + y - a * a * 3, wz, 0.1, 3 * (1 - a * 1.6), 0.6, 2);
  }
}

function crater(f: CalderaFire, x: number, z: number, a: number, k: number, phase: number) {
  if (a <= 0 || a > 2.6) return;
  const p = f.at(x, z);
  const { x: wx, y: wy, z: wz } = p;
  f.spark(wx, wy + 0.5, wz, 5.5, 1.6 * Math.exp(-a * 13), 0.6);
  for (let i = 0; i < 15; i++) {
    const turn = i * 2.4 + k;
    const r = CRATER_REACH * (0.12 + 0.62 * dice(i + k * 9, 61));
    const h = 3.4 * Math.exp(-a * 3.6) * clamp(a * 18) * (0.35 + 0.65 * dice(i + k * 9, 62));
    const q = f.at(x + Math.cos(turn) * r, z + Math.sin(turn) * r);
    const heat = 0.3 + 0.4 * Math.exp(-a * 4);
    if (i % 3) f.hearth(q.x, q.y - 0.2, q.z, h * 1.4, 0.9 + h * 0.7, i * 5.1 + k, heat);
    else f.flame(q.x, q.y - 0.1, q.z, h * 1.3, 0.6 + h * 0.6, i * 5.1 + k, heat);
  }
  for (let i = 0; i < 6; i++) {
    const turn = i * 1.05 + k;
    const r = CRATER_REACH * 0.5 + a * 0.9;
    const q = f.at(x + Math.cos(turn) * r, z + Math.sin(turn) * r);
    f.plume(q.x, q.y, q.z, 3.4 * (1 - Math.exp(-a * 7)), 1.5 + a, i * 2.3 + k, a / (0.75 + 0.3 * dice(i, 63)));
  }
  for (let i = 0; i < 5; i++) {
    const q = f.at(x + Math.cos(i * 1.9) * 0.8, z + Math.sin(i * 1.9) * 0.8);
    f.smoke(q.x, q.y + 0.8 + a * (1.4 + i * 0.3), q.z, 1.7 + a * 1.7, i * 3.3 + k, a / 1.9);
  }
  lip(f, x, z, a, k, phase);
  throwRock(f, x, z, a, 15, 0.5, 4.8, k + 3);
  throwSparks(f, x, z, a, 34, 7.5, k + 5);
}

/** Broken floor pushed up round a hole. */
function lip(f: CalderaFire, x: number, z: number, a: number, k: number, phase: number) {
  const rise = heave(clamp(a / 0.16)) * (1 - ease(clamp((phase - 0.88) / 0.11)));
  for (let i = 0; i < 17; i++) {
    const turn = (i / 17) * Math.PI * 2 + (dice(i + k * 5, 64) - 0.5) * 0.8;
    const r = CRATER_REACH * (0.6 + 0.36 * dice(i + k * 5, 65));
    const big = 0.4 + 1.1 * dice(i + k * 5, 66) ** 2;
    const high = 0.35 + 0.6 * big;
    const p = f.at(x + Math.sin(turn) * r, z + Math.cos(turn) * r);
    const y = p.y - high * 0.6 + high * 0.75 * rise;
    const yaw = f.yaw + turn + (dice(i + k, 67) - 0.5) * 1.2;
    const roll = (dice(i + k, 68) - 0.5) * 0.9;
    const heat = 0.9 * Math.exp(-a * 1.1);
    f.rock.push(p.x, y, p.z, big * 1.5, high * 1.5, big * 0.6, yaw, (0.5 + 0.5 * dice(i, 69)) * rise, roll, heat);
  }
}

// ── Eruption: fire breaks out of the floor where the shock passes, ring after ring of uneven spots ──

function blast(f: CalderaFire, age: number) {
  const pace = BLAST_REACH / (NOVA.travel * CAST_TIME.Eruption);
  let k = 0;
  for (let ring = 0; ring < 10; ring++) {
    const r0 = 1.7 + ring * 1.12;
    const n = Math.round(r0 * 3.3);
    for (let i = 0; i < n; i++, k++) {
      const r = Math.min(BLAST_REACH - 0.3, r0 + (dice(k, 71) - 0.5) * 1.6);
      const a = age - r / pace - 0.13 * dice(k, 75);
      if (a <= -0.02 || a > 1.5) continue;
      const turn = ((i + (dice(k, 72) - 0.5) * 0.8) / n) * Math.PI * 2 + ring;
      const p = f.at(Math.sin(turn) * r, Math.cos(turn) * r);
      eruptAt(f, p, a, k, turn);
    }
  }
}

function eruptAt(f: CalderaFire, p: T.Vector3, a: number, k: number, turn: number) {
  // neighbours surge together: a few great jets with low fire between them
  const surge = 0.5 + 0.5 * Math.sin(turn * 5 + k * 0.013) * Math.sin(turn * 3 + 1.7);
  const tall = dice(k, 73) * (0.45 + 0.75 * surge);
  if (a > 0 && a < 0.75) {
    const h = (0.9 + 4.4 * tall * tall) * clamp(a * 9) * (1 - ease(a / 0.75));
    const low = Math.min(h, 1.5);
    if (h > 1.5) f.flame(p.x, p.y - 0.3, p.z, h * 1.15, 0.5 + h * 0.46, k * 2.7, 0.3 - a * 0.3);
    f.hearth(p.x, p.y - 0.2, p.z, low * 1.7, 1.2 + low * 0.55, k * 2.7, 0.45 - a * 0.3);
  }
  const pick = k % 5;
  if (pick === 0) f.smoke(p.x, p.y + 0.5 + a * 1.3, p.z, 1.6 + a * 1.9, k * 1.3, a / 1.15);
  else if (pick === 1) {
    const u = clamp(a / 1.1);
    const up = heave(clamp(a / 0.14)) * (1 - ease(clamp((a - 0.42) / 0.5)));
    const high = 0.6 + 0.9 * dice(k, 74);
    const y = p.y - high * 0.62 + high * 0.85 * up;
    f.rock.push(p.x, y, p.z, 1.15, high * 1.9, 0.8, f.yaw + turn, 0.7 * up, (tall - 0.5) * 0.6, 1 - u);
  } else if (pick === 2 && a > 0 && a < 0.8) {
    const h = 6.5 * a - 0.5 * G * a * a;
    f.spark(p.x, p.y + Math.max(0.1, h), p.z, 0.11, 3.4 * (1 - a / 0.8), 0.7, 1.8);
  }
}

/** Draws the cast `phase` of the way through, and its warnings on the ground. */
export function drawCast(f: CalderaFire, spell: Spell | undefined, phase: number): void {
  const [one, two, three] = f.scorch.zones;
  one.tell(0, 0);
  two.tell(0, 0);
  three.tell(0, 0);
  if (!spell) return;
  const length = CAST_TIME[spell];
  if (spell === 'Fissure') {
    const t = (phase - RIFT.start) / RIFT.travel;
    one.set(RIFT_AREA.x, RIFT_AREA.z + RIFT_AREA.long / 2, RIFT_AREA.half, RIFT_AREA.long / 2);
    one.tell(phase / RIFT.start, Math.min(phase * 9, 1.5 - t));
    const age = t * RIFT.travel * length;
    if (age > 0) {
      slabs(f, age, phase);
      riftFire(f, age, phase);
    }
  } else if (spell === 'Barrage') {
    for (let i = 0; i < TARGETS.length; i++) {
      const x = TARGETS[i].x * S;
      const z = TARGETS[i].z * S;
      const since = phase - landing(i);
      const zone = f.scorch.zones[i];
      zone.set(x, z, CRATER_REACH, 0);
      zone.tell(1 + since / BOLIDE.warning, Math.min((since + BOLIDE.warning) * 14, 1 - since * 6));
      const fall = 1 + since / BOLIDE.fall;
      if (fall > 0 && fall < 1) bolide(f, x, z, fall, i);
      else crater(f, x, z, since * length, i, phase);
    }
  } else {
    const t = (phase - NOVA.start) / NOVA.travel;
    one.set(0, 0, BLAST_REACH, 0);
    one.tell(phase / NOVA.start, Math.min(phase * 9, 1.15 - t));
    if (t > 0) blast(f, t * NOVA.travel * length);
  }
}
