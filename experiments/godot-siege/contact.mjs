// Bounded live military visuals. Sample the same shots, queued zones and expanding bursts on both clocks.
import { E, EV, G } from '../../shots/duel/fight.mjs';

const hits = Array.from({ length: 12 }, () => ({ at: -5, x: 0, z: 0, r: 0 }));
let cursor = 0;
function matrix(buf, i, x, y, z, length, width, sin, cos, kind, f) {
  buf[i] = cos * width;
  buf[i + 2] = sin * length;
  buf[i + 3] = x;
  buf[i + 5] = 1;
  buf[i + 7] = y;
  buf[i + 8] = -sin * width;
  buf[i + 10] = cos * length;
  buf[i + 11] = z;
  buf[i + 12] = kind;
  buf[i + 13] = f;
}
export function lines(a, p, tick) {
  a.fill(0, p);
  if (tick === 0) {
    cursor = 0;
    for (const h of hits) h.at = -5;
    return;
  }
  tracers(a, p, tick);
  areas(a, p, tick);
}
function tracers(a, p, tick) {
  let n = 0;
  for (let j = 0; j < EV.n; j++) {
    if (EV.kind[j] === E.troopBurst) {
      const h = hits[cursor];
      if (tick - h.at > 7) {
        h.x = EV.x[j];
        h.z = EV.z[j];
        h.at = tick;
        h.r = EV.v[j];
        cursor = (cursor + 1) % hits.length;
      }
    }
    if (EV.kind[j] !== E.rayEnd || !j || EV.kind[j - 1] !== E.rayStart || n === 72) continue;
    const x = EV.x[j];
    const z = EV.z[j];
    const dx = x - EV.x[j - 1];
    const dz = z - EV.z[j - 1];
    const d = Math.hypot(dx, dz);
    if (d < 0.4) continue;
    matrix(a, p + n * 16, x - dx * 0.5, (EV.y[j] + EV.y[j - 1]) * 0.5, z - dz * 0.5, d, 0.1, dx / d, dz / d, 1, 1);
    n++;
  }
}
function areas(a, p, tick) {
  let k = 0;
  for (const q of G.troopWar.queue) {
    if (q.type !== 'burst' || !q.seconds) continue;
    const f = 1 - (q.at - G.time) / q.seconds;
    matrix(a, p + 16 * (72 + k), q.x, 0.085, q.z, 2.1 * q.radius, 2.1 * q.radius, 0, 1, 2, 0.25 + 0.5 * f * f);
    if (++k === 12) break;
  }
  for (let j = 0; j < 12; j++) {
    const h = hits[j];
    const age = (tick - h.at) / 7.2;
    if (age < 0 || age >= 1) continue;
    const d = 2.1 * h.r * (1 - (1 - age) ** 4);
    matrix(a, p + 16 * (84 + j), h.x, 0.09, h.z, d, d, 0, 1, 3, 1 - age * age);
  }
}
