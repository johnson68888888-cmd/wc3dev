// 万渊葬潮: the ground water runs back into a rift, a shadow grows in it, the leviathan breaks out, drinks the air, falls
// on the lane, slaps its tail and goes under again. The body itself is posed by view.ts from the same path.
import { beat, TIDE, WHALE, whaleAt } from '../data/tide.ts';
import { dice } from '../fx/cards.ts';
import type { Cast } from './court.ts';
import { fromCast, glide, sat } from './lane.ts';
import { LUME, type Spray } from './spray.ts';
import { SHAPE } from './wet-ground.ts';

export const LOCK = beat('QE', 'Ultimate', 0);
const D = TIDE.depths;
const LONG = D.to - D.from;
/** Second (after the lock) at which the snout breaks the surface, and at which the dive shuts the water over it. */
const BREACH = 0.28;
const DIVE = 3.05;
const at = { along: 0, up: 0, pitch: 0 };

function warn(s: Spray, c: Cast, t: number, w: number): void {
  const [mx, , mz] = fromCast(c, D.from + LONG / 2, 0);
  const fade = c.cut ? 1 - sat((t - c.end) / 0.3) : Math.min(sat(t / 0.3), 1 - sat((w - WHALE.bite + 0.12) / 0.25));
  s.ground.zone(SHAPE.strip, mx, mz, c.yaw, D.half, LONG / 2, t / (LOCK + WHALE.lunge), fade, 1);
  const tail = Math.min(sat((w - WHALE.lunge) / 0.25), 1 - sat((w - WHALE.slap) / 0.25));
  const [sx, , sz] = fromCast(c, D.slapAt, 0);
  s.ground.zone(SHAPE.disc, sx, sz, 0, D.slapR, 0, (w - WHALE.lunge) / (WHALE.slap - WHALE.lunge), tail);
}
/** Runnels drawn back over the whole lane into the rift, faster and faster. */
function ebb(s: Spray, c: Cast, t: number, w: number): void {
  if (w > WHALE.lunge) return;
  const pull = glide(t / LOCK);
  for (let i = 0; i < 110; i++) {
    const life = (dice(i + c.serial, 31) + t * (0.35 + pull * 0.75)) % 1;
    const a = D.to * (1 - life) ** 1.25;
    const b = (dice(i, 32) - 0.5) * 2 * D.half * (0.35 + 0.65 * (1 - life));
    const [x, y, z] = fromCast(c, a, b + Math.sin(life * 9 + i) * 0.25);
    // while it inhales the water leaves the ground
    const lift = w > 0.75 ? sat((w - 0.75) * 1.4) * life * life * 3.6 * dice(i, 33) : 0;
    const v = 6 + pull * 9;
    const size = (0.13 + 0.3 * dice(i, 34) ** 3) * sat(t * 1.4) * (0.5 + pull * 0.7);
    s.melt.gob(x, y + 0.08 + lift, z, -Math.sin(c.yaw) * v, lift, -Math.cos(c.yaw) * v, size, 0.8 - life * 0.3);
    if (i % 5 === 0) s.wet(x, z, 0, 0.55, 0.4 + pull * 0.35, 0.5);
  }
}
function rift(s: Spray, c: Cast, t: number, w: number): void {
  const [x, y, z] = fromCast(c, -0.4, 0);
  const open = c.cut
    ? 1 - sat((t - c.end) / 0.5)
    : Math.min(glide(t / LOCK) * 0.72 + glide((w + 0.15) / 0.4) * 0.38, 1.1);
  const shut = 1 - glide((w - WHALE.lunge - 0.25) / 1.6);
  s.ground.trench(x, z, c.yaw, 5.4, open * shut);
  // what swims below: small and slow at first, then it fills the rift and comes up
  const rise = sat(t / LOCK);
  const far = 21 * (1 - glide(rise * 1.15));
  const [sx, , sz] = fromCast(c, far, Math.sin(rise * 5) * 1.6 * (1 - rise));
  const seen = Math.min(sat((t - 0.3) * 1.6), 1 - sat((w + 0.45) / 0.4));
  s.ground.shadow(sx, sz, 8 + rise * 5, c.cut ? 0 : seen * 0.9);
  if (c.cut || w > 0.6) return;
  const boil = glide((t - 0.5) / 1.4);
  for (let i = 0; i < 26; i++) {
    const turn = i * 2.4 + t * 2.2;
    const r = (0.6 + 3.8 * dice(i, 35)) * open;
    const u = (dice(i, 36) + t * 1.6) % 1;
    s.melt.gob(
      x + Math.cos(turn) * r,
      y + Math.sin(u * Math.PI) * 1.1 * boil,
      z + Math.sin(turn) * r,
      0,
      1 - u * 2,
      0,
      0.24 * boil * (1 - u * 0.5),
      0.8,
    );
    if (i % 6 === 0) s.mist(x + Math.cos(turn) * r, y + 0.6, z + Math.sin(turn) * r, 2.6, i, u);
  }
}
function breach(s: Spray, c: Cast, w: number): void {
  const a = w - BREACH;
  if (a <= 0 || a > 1.8) return;
  const [x, y, z] = fromCast(c, 0, 0);
  const crown = { x, z, yaw: c.yaw, age: a, run: 0, rise: 0.22, hang: 0.22, fall: 0.62 };
  s.melt.curtain({ ...crown, rx: 4, rz: 3.2, high: 5.6, out: 3.6, seed: c.serial });
  s.melt.curtain({ ...crown, rx: 3, rz: 2.4, high: 8.8, out: 1.5, rise: 0.3, seed: c.serial + 3 });
  s.melt.curtain({
    ...crown,
    rx: 5.2,
    rz: 4.6,
    high: 2.2,
    out: 3.4,
    rise: 0.14,
    hang: 0.08,
    fall: 0.4,
    seed: c.serial + 6,
  });
  s.scatter(x, y + 2, z, a, 90, 17, 9, 0.62, c.serial);
  for (let i = 0; i < 9; i++) {
    const turn = i * 0.7;
    s.gout(
      x + Math.cos(turn) * 3.4,
      y,
      z + Math.sin(turn) * 3.4,
      4.2,
      6.5,
      i + c.serial,
      (a - dice(i, 37) * 0.1) / 0.95,
    );
    s.mist(x + Math.cos(turn) * 4, y + 2 + a * 2, z + Math.sin(turn) * 4, 5 + a * 3, i * 5, a / 1.8);
  }
  if (a < 0.35) s.wet(x, z, 0, 3 + a * 14, 1, 1);
}
/** Air and spray torn into the open mouth: a funnel with depth, not a disc. */
function inhale(s: Spray, c: Cast, w: number): void {
  const k = Math.min(sat((w - 0.72) / 0.25), 1 - sat((w - WHALE.lunge + 0.06) / 0.1));
  if (k <= 0) return;
  const jaw = at.along + WHALE.nose * 0.9 * Math.cos(at.pitch);
  const high = at.up + 1.9 + WHALE.nose * 0.9 * Math.sin(at.pitch);
  for (let i = 0; i < 70; i++) {
    const life = (dice(i, 38) + w * 1.9) % 1;
    const far = (1 - life) ** 1.4;
    const turn = (i % 5) * 1.257 + far * 5 + w * 6;
    const r = 0.5 + far * 4.6;
    const [x, y, z] = fromCast(c, jaw + far * 11, Math.cos(turn) * r);
    const h = high * (1 - far * 0.75) + Math.sin(turn) * r * 0.55;
    if (h < 0.05) continue;
    const v = 16;
    if (i % 2) s.melt.gob(x, y + h, z, -Math.sin(c.yaw) * v, 3, -Math.cos(c.yaw) * v, 0.26 * k * (0.4 + far), 0.6);
    else s.drop(x, y + h, z, -Math.sin(c.yaw) * v, 3, -Math.cos(c.yaw) * v, 0.24, k);
  }
  for (let i = 0; i < 6; i++) {
    const life = (i / 6 + w * 1.3) % 1;
    const [x, y, z] = fromCast(c, jaw + (1 - life) * 9, 0);
    s.mist(x, y + high * (0.35 + life * 0.6), z, 1.6 + (1 - life) * 4.5, i * 7, 0.15 + life * 0.45);
  }
}
/** Two walls of water stand up beside the body as it comes down the lane. */
function furrow(s: Spray, c: Cast, w: number): void {
  const a = w - WHALE.lunge;
  if (a <= 0 || a > 2) return;
  for (let k = 0; k < 6; k++) {
    const far = 4 + k * 3.7;
    const age = a - 0.045 * k - 0.05;
    for (const side of [-1, 1]) {
      const [x, y, z] = fromCast(c, far, side * (D.half - 0.5 + Math.max(0, age) * 1.1));
      const high = 4.2 + 1.9 * Math.sin(k * 0.62);
      s.melt.curtain({
        x,
        z,
        yaw: c.yaw,
        rx: 0.5,
        rz: 2.3,
        high,
        out: 1.9,
        age,
        rise: 0.13,
        hang: 0.16,
        fall: 0.55,
        run: 0,
        seed: c.serial + k * 3 + side,
      });
      s.scatter(x, y + high * 0.6, z, age, 9, 9, 5, 0.42, c.serial + k * 7 + side);
      s.gout(x, y, z, 3.4, high * 1.35, k + side, age / 0.8);
    }
    const [x, , z] = fromCast(c, far, 0);
    if (age > 0 && age < 0.25) s.wet(x, z, 0, D.half + 0.6, 1, 1);
  }
}
/** The snout goes into the ground at the end of the lane. */
function bite(s: Spray, c: Cast, w: number): void {
  const hit = w - WHALE.bite;
  const [x, y, z] = fromCast(c, 21.5, 0);
  if (hit <= 0) return;
  s.melt.curtain({
    x,
    z,
    yaw: c.yaw,
    rx: 4.4,
    rz: 2,
    high: 7.6,
    out: 4.2,
    age: hit,
    rise: 0.16,
    hang: 0.14,
    fall: 0.6,
    run: 0,
    seed: c.serial + 90,
  });
  s.burst(x, y, z, hit, 5.2, c.serial + 91);
  for (let i = 0; i < 20; i++) {
    if (hit > 1.5) break;
    const turn = i * 2.4;
    const v = 3 + 8 * dice(i, 39);
    const h = (6 + 8 * dice(i, 40)) * hit - 8.5 * hit * hit;
    if (h < 0) continue;
    const size = 0.3 + 0.6 * dice(i, 41);
    s.stones.push(
      x + Math.cos(turn) * v * hit,
      y + h,
      z + Math.sin(turn) * v * hit,
      size,
      size,
      size,
      turn,
      hit * 7,
      hit * 5,
      0,
    );
  }
}
function slap(s: Spray, c: Cast, w: number): void {
  const a = w - WHALE.slap;
  if (a <= 0) return;
  const [x, y, z] = fromCast(c, D.slapAt, 0);
  s.burst(x, y, z, a, 5.6, c.serial + 30);
  s.ring(x, z, a, 2, D.slapR + 1.6, 3.4, 0.3, c.serial + 31);
  s.melt.curtain({
    x,
    z,
    yaw: c.yaw,
    rx: 4.8,
    rz: 1,
    high: 6.6,
    out: 2.4,
    age: a,
    rise: 0.12,
    hang: 0.12,
    fall: 0.5,
    run: 0,
    seed: c.serial + 32,
  });
}
/** It goes under where the lane ends; swell and foam run out over the ground and thin away. */
function dive(s: Spray, c: Cast, w: number): void {
  const a = w - DIVE;
  if (a <= 0) return;
  const [x, y, z] = fromCast(c, 22, 0);
  s.ring(x, z, a, 2.4, 7.5, 2, 0.55, c.serial + 50);
  s.ring(x, z, a - 0.75, 1.4, 8.5, 1, 0.7, c.serial + 51);
  if (a < 1.3) {
    s.wet(x, z, 0, 4.6, 0.85, 1);
    for (let i = 0; i < 18; i++) {
      const u = (dice(i, 42) + a * 1.5) % 1;
      const turn = i * 2.4;
      const r = 3.4 * dice(i, 43);
      s.melt.gob(
        x + Math.cos(turn) * r,
        y + Math.sin(u * Math.PI) * 0.9,
        z + Math.sin(turn) * r,
        0,
        1 - 2 * u,
        0,
        0.42 * (1 - a / 1.3),
        0.7,
      );
    }
  }
  for (let i = 0; i < 12; i++) {
    const [mx, my, mz] = fromCast(c, 2 + i * 1.9, Math.sin(i * 2.1) * 3);
    s.mist(mx, my + 0.8 + a * 0.25, mz, 4.4 + a, i * 3, (a + dice(i, 44) * 0.5) / 3.6);
  }
}

export function depths(s: Spray, c: Cast, t: number): void {
  const w = t - LOCK;
  warn(s, c, t, w);
  rift(s, c, t, w);
  if (c.cut) return;
  ebb(s, c, t, w);
  if (w <= 0) return;
  whaleAt(w, at);
  breach(s, c, w);
  inhale(s, c, w);
  furrow(s, c, w);
  bite(s, c, w);
  slap(s, c, w);
  dive(s, c, w);
  const glow = 0.5 * Math.exp(-Math.abs(w - BREACH) * 6) + 0.6 * Math.exp(-Math.abs(w - WHALE.bite) * 8);
  const [x, y, z] = fromCast(c, w < 1 ? 0 : 18, 0);
  s.halo(x, y + 3, z, 16, glow, LUME);
}
