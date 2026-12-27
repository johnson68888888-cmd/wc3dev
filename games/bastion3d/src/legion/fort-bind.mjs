// Three twisting strands reach the target before the snare closes around it.

import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { air, halo, illuminate, motes, nose, pathDir, spot, travel } from './fort-air.mjs';
import { ramp } from './fort-motion.mjs';
import { clock } from './works-air.mjs';

function chargeCore(l, t) {
  nose.copy(l.from);
  const time = clock.value;
  const charge = ramp(-1.08, -0.26, t) * (1 - ramp(0.08, 0.31, t));
  if (l.connected && charge > 0) {
    halo(nose, l.hue, charge * 0.83, 2.08);
    for (let i = 0; i < (l.low ? 4 : 11); i++) {
      const u = (i * 0.618 + time * 1.31) % 1;
      const a = i * 2.38 + u * 2.67;
      const r = 0.94 * (1 - u);
      pathDir.set(Math.cos(a), 0.38 * Math.sin(2 * a), Math.sin(a)).normalize();
      spot.copy(nose).addScaledVector(pathDir, r);
      air.soul
        .tint(0.072, 0.7, 1.2)
        .along(spot.x, spot.y, spot.z, 0.142, 0.57, pathDir, i, charge * Math.sin(u * Math.PI));
    }
  }
}
export function bindShot(l, t) {
  chargeCore(l, t);
  if (!l.connected && t < 0) {
    travel(spot, l.from, l.hit, 1 + t / l.fly, 1.18);
    halo(spot, l.hue, 1.1, 0.76);
  }
  const time = clock.value;
  if (t < 0 || t > 2.15) return;
  const power = ramp(-0.23, 0.005, t) * (1 - ramp(0.93, 1.82, t));
  const f = Math.exp(-Math.abs(t) * 12);
  if (l.connected && t < 1.29)
    for (let j = 0; j < (l.low ? 6 : 14); j++) {
      const u = (time * 1.03 + j * 0.618) % 1;
      travel(spot, nose, l.hit, u, 1.18);
      halo(spot, l.hue, 0.151 * power, 0.68);
    }
  illuminate(l, l.hit, 2.5 * power + 4 * f);
  halo(l.hit, l.hue, 1.12 * f + 0.18 * power, 1.51);
  motes(l.hit, 42, t, l.hue, 3.15, 2.14);
  for (let i = 0; i < (l.low ? 5 : 13); i++) {
    const a = i * 2.4 + time * 1.22;
    const r = 0.32 + dice(i, 4) * 0.34;
    const x = l.center.x + Math.sin(a) * r;
    const z = l.center.z + Math.cos(a) * r;
    const y = groundY(x, z);
    const u = (i * 0.564 + time * 0.79) % 1;
    air.soul.tint(0.018, 0.36, 0.9).face(x, y + 0.44 + u * 0.58, z, 0.21, 0.91, i, power * Math.sin(u * Math.PI));
    air.smoke.tint(0.14, 0.43, 0.64).face(x, y + 0.1 + 0.18 * u, z, 1, 0.66, i, 1 - power * 0.71);
  }
}
