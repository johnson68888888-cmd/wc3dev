// The payload leaves the cradle as a separate mesh so demolition cannot recall it.

import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { air, halo, illuminate, motes, pathDir, scatter, spot, tmp, travel } from './fort-air.mjs';
import { ramp } from './fort-motion.mjs';
import { clock } from './works-air.mjs';

function flight(l, t) {
  const { stone, from: launch } = l;
  const p = (t + l.fly) / l.fly;
  if (t < 0 && p >= 0) {
    if (stone) {
      stone.visible = true;
      travel(spot, launch, l.hit, p, 1.18);
      stone.position.copy(spot);
      stone.rotation.set(1.14 + p * 6.2, l.yaw, 0, 'YXZ');
    } else {
      travel(spot, launch, l.hit, p, 1.18);
      halo(spot, l.hue, 1.6, 0.9);
    }
    for (let i = 0; i < (l.low ? 5 : 12); i++) {
      const u = p - i * 0.021;
      if (u <= 0) break;
      travel(spot, launch, l.hit, u, 1.18);
      const w = 0.46 + i * 0.047;
      air.smoke.tint(0.28, 0.196, 0.125).face(spot.x, spot.y, spot.z, w, w, i, i * 0.078);
    }
    cinderFlight(l, p, launch);
  }
}
export function siegeShot(l, t) {
  if (t < 0) return flight(l, t);
  if (t > 1.45) return;
  const f = Math.exp(-t * 14);
  illuminate(l, l.hit, f * 9);
  halo(l.hit, l.hue, 1.68 * f, 2.16);
  motes(l.hit, l.low ? 23 : 60, t, [3.4, 1.39, 0.16], 5.75, 7.2);
  scatter(l, t);
  cinderBurst(l, t);
  for (let i = 0; i < (l.low ? 10 : 21); i++) {
    const v = (t - dice(i, 40) * 0.086) / (1.24 - 0.47 * dice(i, 41));
    if (v < 0 || v >= 1) continue;
    const angle = i * 2.4;
    const r = 0.13 + (1 - (1 - v) ** 3) * (1.15 + dice(i, 43) * 1.42);
    const x = l.center.x + r * Math.sin(angle);
    const z = l.center.z + r * Math.cos(angle);
    const w = 0.63 + v * 1.41;
    const h = (i % 4 ? 1 : 1.88) * (0.43 + 0.96 * dice(i, 44)) * (0.45 + Math.sin(Math.PI * v));
    air.dust.tint(0.53, 0.35, 0.2).stand(x, groundY(x, z) - 0.04, z, w, h, 0.26, i, v);
  }
}

function cinderFlight(l, u, from) {
  travel(spot, from, l.hit, u, 1.18);
  const power = ramp(0, 0.067, u);
  halo(spot, l.hue, 0.39 * power, 1.58);
  illuminate(l, spot, 1.46 * power);
  pathDir.subVectors(from, l.hit);
  pathDir.y -= 4.72 * (1 - 2 * u);
  pathDir.normalize();
  for (let i = 0; i < (l.low ? 4 : 9); i++) {
    const angle = i * 2.4;
    const r = 0.11 + 0.147 * dice(i, 31);
    tmp.copy(spot).addScaledVector(pathDir, 0.08);
    tmp.x += r * Math.cos(angle);
    tmp.y += r * Math.sin(angle);
    tmp.z += 0.16 * Math.sin(angle);
    air.fire.along(
      tmp.x,
      tmp.y,
      tmp.z,
      0.32 + 0.29 * dice(i, 42),
      power * (0.65 + 1.01 * dice(i, 32)),
      pathDir,
      i,
      0.57 + 0.26 * dice(i, 41),
    );
  }
  for (let i = 0; i < (l.low ? 13 : 37); i++) {
    const f = (i * 0.618 + clock.value * 2.43) % 1;
    if (u < 0.32 * f) continue;
    travel(tmp, from, l.hit, u - f * 0.32, 1.18);
    const a = i * 2.4;
    const r = 0.14 + f * dice(i, 9) * 0.48;
    tmp.x += r * Math.cos(a);
    tmp.y += r * Math.sin(a) + f * 0.15;
    air.bolt
      .tint(2.7 * (1 - f), 0.68 * (1 - f), 0.03)
      .along(tmp.x, tmp.y, tmp.z, 0.036, 0.175 * (1 - f), pathDir, i, f);
  }
}
function cinderBurst(l, age) {
  const fade = 1 - ramp(0.37, 1.38, age);
  for (let i = 0; i < (l.low ? 7 : 16); i++) {
    const t = age - dice(i, 7) * 0.105;
    if (t <= 0) continue;
    const a = i * 2.4;
    const r = (0.14 + 1.24 * dice(i, 14)) * ramp(-0.07, 0.26, t);
    const x = l.center.x + Math.cos(a) * r;
    const z = l.center.z + Math.sin(a) * r;
    const size = (0.41 + dice(i, 8) * 1.48) * Math.exp(-t * 2.16) * fade;
    if (size < 0.028) continue;
    air.fire.stand(x, groundY(x, z) - 0.015, z, 0.57 * size + 0.26, size * 1.18, 0.34, i, 0.57 + 0.43 * fade);
  }
  if (fade > 0.02) halo(l.center, l.hue, 0.43 * fade, 2.6);
}
