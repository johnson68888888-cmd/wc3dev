// A continuous strand follows the sting, then spatters and steams after contact.

import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { acid, air, halo, illuminate, motes, nose, pathDir, spot, travel } from './fort-air.mjs';
import { ramp } from './fort-motion.mjs';

function stream(l, t) {
  const shot = t + l.fly;
  const jet = l.from;
  const charge = ramp(-0.52, 0, shot) * (1 - ramp(0.26, 0.46, shot));
  nose.copy(jet);
  if (l.connected && charge > 0) {
    halo(nose, l.hue, 0.74 * charge, 1.04);
    illuminate(l, nose, charge * 0.84);
  }
  if (shot < 0) return;
  const count = l.low ? 19 : 36;
  for (let i = 0; i < count; i++) {
    const lag = (i / count) * Math.min(0.31, l.fly * 0.97);
    const u = (shot - lag) / l.fly;
    if (u < 0 || u > 1) continue;
    nose.copy(jet);
    travel(spot, nose, l.hit, u, 1.16);
    const spread = 0.015 + 0.136 * (i / count) * u;
    spot.x += Math.sin(i * 11.5) * spread;
    spot.y += Math.cos(i * 3.2) * spread;
    pathDir.subVectors(l.hit, nose);
    pathDir.y += 4.64 * (1 - 2 * u);
    const w = i === 0 ? 0.346 : (0.158 + 0.076 * dice(i, 1)) * (1 - (0.32 * i) / count);
    acid.gob(spot.x, spot.y, spot.z, pathDir.x, pathDir.y, pathDir.z, w, 0.68 + 0.35 * dice(i, 31));
    if (i % 5 === 0) halo(spot, l.hue, 0.27, 0.84);
  }
}
export function acidShot(l, t) {
  stream(l, t);
  if (t < 0 || t > 2.55) return;
  const { x, z } = l.center;
  const power = ramp(0, 0.085, t) * (1 - ramp(0.34, 1.9, t));
  illuminate(l, l.hit, 2.4 * power);
  halo(l.hit, l.hue, 0.68 * power, 1.56);
  motes(l.hit, 21, t, l.hue, 3.85, 6.1);
  acid.curtain({
    x,
    z,
    yaw: 0.11,
    rx: 0.34,
    rz: 0.24,
    high: 0.8,
    out: 1.14,
    age: t - 0.09,
    rise: 0.115,
    hang: 0.033,
    fall: 0.39,
    run: 0.092,
    seed: 15,
  });
  for (let i = 0; i < (l.low ? 24 : 63); i++) {
    const v = t - dice(i, 52) * 0.23;
    if (v < 0 || v > 0.96) continue;
    const a = i * 2.41;
    const rad = 0.77 + 2.58 * dice(i, 53);
    const vy = 4.82 * dice(i, 50);
    const dx = rad * Math.sin(a);
    const dz = rad * Math.cos(a);
    const px = x + v * dx;
    const pz = z + v * dz;
    const py = l.hit.y + v * vy - 8.7 * v * v;
    if (py > groundY(px, pz))
      acid.gob(px, py, pz, dx, vy - 17.4 * v, dz, 0.044 + 0.127 * dice(i, 54) ** 3, 0.88 - 0.73 * v);
  }
  vapor(l, t, x, z);
}
function vapor(l, t, x, z) {
  for (let i = 0; i < (l.low ? 8 : 26); i++) {
    const v = t - 0.11 - 1.16 * dice(i, 62);
    if (v < 0 || v > 1) continue;
    const r = 0.21 + 1.01 * dice(i, 61);
    const px = x + Math.sin(i * 7) * r;
    const pz = z + Math.cos(i * 7) * r;
    const y = groundY(px, pz);
    const w = 0.53 + 0.73 * v;
    air.smoke.tint(0.28, 0.5, 0.037).face(px, y + 0.15 + v * 0.79, pz, w, w, i, v);
    if (v < 0.38) acid.gob(px, y + 0.07, pz, 0, 0.07, 0, 0.15 * Math.sin((v / 0.38) * Math.PI), 1.17);
  }
}
