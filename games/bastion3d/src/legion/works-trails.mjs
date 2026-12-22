// Emitter paths measured in metres in the fitted model frame.
import { dice } from '../fx/cards.ts';
import { at, glow, halo, light, lodLevel, loop, pools, pose, pt, puff, thread } from './works-air.mjs';

const TAU = Math.PI * 2;
const amber = [1.48, 0.49, 0.074];
const gold = [1.52, 0.88, 0.29];
const red = [1, 0.026, 0.015];
const toxic = [0.49, 1, 0.045];
const teal = [0.066, 1.21, 1.31];
const violet = [0.52, 0.117, 1.29];
const plum = [1.1, 0.043, 0.47];
const ochre = [0.48, 0.37, 0.26];
function bath(t, a) {
  const ex = loop(t * 0.42);
  for (let i = 0; i < (lodLevel ? 7 : 15); i++) {
    const u = loop(ex + dice(i, 9));
    const z = ((i % 3) - 1) * 1.15 + (dice(i, 4) - 0.5) * 0.6;
    const y = 2.28 - Math.abs(z - 0.84) * 0.13;
    puff(
      -0.43 + dice(i, 5) * 0.66 + 0.27 * u,
      y + u * 0.69,
      z + u * 0.32,
      [0.29, 0.102, 0.065],
      (0.19 + 0.67 * u) * a,
      i,
      u,
    );
  }
  for (let i = 0; i < 3; i++) {
    const z = 1.11 - i * 1.14;
    const h = [1.83, 1.68, 1.55][i];
    halo(0.36, h, z, red, 0.94, (0.15 + 0.12 * Math.sin(3.1 * t - i * 1.62)) * a);
  }
  light(0.77, 1.28, -0.14, red, 0.43 * a, 2.1);
}
function quarry(t, a) {
  const cycle = loop(t / 4.9);
  const strike = loop(cycle - 0.804);
  for (let i = 0; i < 11; i++) {
    const u = strike * 4 - dice(i, 8) * 0.25;
    if (u < 0 || u >= 1) continue;
    puff(
      -1.33 + 0.67 * (dice(i, 7) - 0.5) + u * 0.23,
      0.79 + u * 0.53,
      0.17 + (dice(i, 9) - 0.5) * (0.45 + u),
      ochre,
      (0.19 + u * 0.65) * a,
      i,
      u,
    );
  }
  for (let i = 0; i < 9; i++) {
    const u = loop(t * 0.99 + dice(i, 5));
    if (u < 0.98)
      puff(1.39 + 0.48 * u, 0.06 + 0.32 * u, (dice(i, 2) - 0.5) * 0.9 + 0.33 * u, ochre, (0.29 + 0.62 * u) * a, i, u);
  }
  light(1.19, 0.81, 0.05, amber, 0.29 * a, 1.9);
}
function souls(t, a) {
  const cx = 0.31 + pose.swing.value;
  const cy = 3.27;
  const cz = -0.69 + pose.swing.value * 0.46;
  const n = lodLevel ? 4 : 8;
  for (let i = 0; i < n; i++) {
    const u = loop(t * (0.39 + dice(i, 7) * 0.28) + dice(i, 2));
    const r = (1 - u ** 1.37) * (1.19 + dice(i, 6) * 0.86);
    const theta = 1.86 * i + u * 2.4;
    const x = cx + r * Math.cos(theta);
    const y = 0.52 + u * 2.75 + 0.29 * Math.sin(5.4 * u + i) * (1 - u);
    const z = cz + r * Math.sin(theta);
    const k = Math.sin(Math.PI * u) ** 0.65 * a;
    const dx = -r * Math.sin(theta) * 0.47 - 0.49 * Math.cos(theta);
    const dz = r * Math.cos(theta) * 0.47 - 0.49 * Math.sin(theta);
    thread(x, y, z, dx, 0.62, dz, 0.34, teal, 0.61 * k, i);
    glow(x + dx * 0.19, y + 0.12, z + dz * 0.19, teal, 0.128, 0.95 * k);
    halo(x, y, z, teal, 0.52, 0.24 * k);
  }
  halo(cx, cy, cz, teal, 2.15, 0.105 + 0.23 * a);
  light(cx + 0.32, cy - 0.28, cz - 0.08, teal, 0.32 + 0.4 * a, 2.76);
}
function cellar(t, a) {
  for (let i = 0; i < (lodLevel ? 7 : 16); i++) {
    const p = loop(t * 0.45 + dice(i, 4));
    const side = i % 2 ? -1 : 1;
    puff(
      0.47 + 0.76 * p,
      0.28 * (1 - p) ** 3 + 0.066,
      side * (1.11 - 0.26 * p) + 0.25 * Math.sin(p * 5 + i),
      [0.24, 0.33, 0.33],
      (0.28 + 0.69 * p) * (1 + 0.25 * a),
      i,
      p,
      0.52,
    );
  }
  const k = 0.5 + 0.45 * Math.sin(t * 1.68 - 2);
  halo(0.685, 0.66, -0.012, amber, 0.54 + 0.16 * a, (0.24 + 0.32 * a) * k);
  light(0.79, 0.59, -0.012, red, (0.23 + 0.18 * a) * k + 0.12, 1.61);
}
function grinder(t, a) {
  for (let i = 0; i < (lodLevel ? 7 : 13); i++) {
    const u = loop(t * 0.61 + dice(i, 12));
    const z = (dice(i, 31) - 0.5) * 1.57 + 0.2;
    puff(0.13 + 0.32 * u, 2.33 + u * 0.82, z + u * 0.27, ochre, (0.35 + u * 0.52) * a, i, u);
    const v = loop(t * 1.65 + dice(i, 3));
    glow(
      0.54 + 0.42 * v,
      1.6 + 0.21 * v - 1.19 * v * v,
      z + v * 0.16,
      gold,
      0.029 + 0.037 * dice(i, 16),
      a * Math.sin(v * Math.PI) * 0.75,
      1.53,
    );
  }
  light(0.8, 1.23, 0.18, amber, 0.37 * a, 1.77);
}
function roots(t) {
  halo(0.36, 1.18, 0, red, 1.7, 0.11 + 0.32 * pose.heart.value);
  light(0.56, 1.15, 0.2, red, 0.26 + 0.75 * pose.heart.value, 2.05);
  for (let i = 0; i < (lodLevel ? 6 : 12); i++) {
    const u = loop(t * 0.32 + dice(i, 7));
    const r = 1.07 + u * 0.65;
    const theta = 2.39 * i;
    const x = Math.sin(theta) * r;
    const z = Math.cos(theta) * r;
    puff(x, 0.09 + 0.27 * u, z, [0.37, 0.037, 0.044], 0.64 + u * 0.49, i, u, 0.59);
    glow(x, 0.08 + 0.84 * u * u, z, red, 0.063, Math.sin(u * Math.PI) * (0.33 + pose.heart.value * 0.42), 1.33);
  }
}
function laboratory(t, a) {
  const k = 0.84 + 0.15 * Math.sin(t * 3.6);
  light(-0.44, 2.43, -1.41, toxic, 0.32 * k * a + 0.068, 1.95);
  halo(-0.57, 2.26, -1.03, toxic, 1.26, 0.24 * k * a);
  light(0.63, 0.93, 0.97, amber, 0.24, 1.64);
  for (let i = 0; i < (lodLevel ? 6 : 14); i++) {
    const u = loop(t * 0.53 + dice(i, 7));
    puff(
      -0.59 + 0.34 * u + 0.11 * Math.sin(4 * u + i),
      3.12 + u * 0.94,
      -1.04 + 0.37 * u,
      [0.31, 0.41, 0.075],
      (0.15 + 0.68 * u) * a,
      i,
      u,
      1.28,
    );
    const v = loop(t * 0.8 + dice(i, 3));
    const theta = i * 2.399;
    glow(
      -0.6 + Math.sin(theta) * 0.362,
      1.56 + v * 0.71,
      -1.04 + 0.35 * Math.cos(theta),
      toxic,
      0.04 + 0.032 * dice(i, 7),
      a * Math.sin(Math.PI * v) * 0.77,
    );
  }
}

function forge(t, a) {
  const hit = loop(t / 2.45 - 0.62) * 2.45;
  const flash = pose.charge.value;
  const x = 0.31;
  const y = 0.8;
  const z = -0.51;
  const k = a * (1 + 0.12 * Math.sin(t * 16));
  light(0.69, 0.98, z, amber, (0.82 + flash * 3) * k, 2.52);
  halo(x + 0.16, y, z, amber, 1.31, k * (0.53 + flash));
  if (a > 0.01) {
    at(x - 0.28, y - 0.11, z);
    pools.hearth.stand(pt.x, pt.y, pt.z, 0.63, 0.39 * a, 0.25, 1.2, k * 0.82);
    for (let i = 0; i < 5; i++) {
      at(x - 0.34 + 0.12 * dice(i, 5), y - 0.07, z + (dice(i, 19) - 0.5) * 0.58);
      pools.flame.stand(pt.x, pt.y, pt.z, 0.12 + 0.15 * dice(i, 9), (0.29 + 0.24 * dice(i, 6)) * a, 0.28, i, k * 0.85);
    }
  }
  for (let i = 0; i < (lodLevel ? 6 : 12); i++) {
    const u = loop(t * 0.48 + dice(i, 3));
    at(-0.17 + 0.71 * u + 0.08 * Math.sin(u * 5 + i), 3.21 + 1.89 * u, 1.54 + 0.3 * u);
    pools.smoke.face(pt.x, pt.y, pt.z, (0.45 + 0.78 * u) * a, (0.47 + 0.97 * u) * a, i, u);
  }
  for (let i = 0; i < (lodLevel ? 17 : 37); i++) {
    const age = hit - dice(i, 2) * 0.06;
    if (age < 0 || age > 0.68) continue;
    const theta = (dice(i, 3) - 0.5) * 3.8;
    const speed = 1.45 + dice(i, 4) * 2.32;
    const X = x + 0.19 + Math.cos(theta) * age * speed;
    const Z = z + Math.sin(theta) * age * speed;
    const Y = y + age * (dice(i, 5) * 2.52 + 0.65) - 5.21 * age * age;
    if (Y > 0.04) glow(X, Y, Z, gold, 0.039 + 0.037 * dice(i, 6), a * (1 - age / 0.68) * 1.47, 1.58);
  }
}
function ritual(t, a) {
  const phase = loop(t / 4.7);
  const h = 2.41 + Math.sin(phase * TAU) * 0.13;
  const power = 0.62 + 0.38 * Math.cos(phase * TAU);
  const x = 0.27;
  const z = -0.068;
  light(x, h - 0.27, z, violet, a * (0.9 + power * 1.41), 2.18);
  halo(x, h, z, violet, 1.43, a * (0.17 + 0.48 * power));
  glow(x, h, z, violet, 0.18 + 0.18 * power, a * 1.53);
  for (let i = 0; i < 3; i++) {
    const [X, Y, Z] = [
      [-0.74, 2.31, 1.4],
      [-0.83, 2.42, 0.11],
      [-0.61, 2.37, -1.45],
    ][i];
    const dx = x - X;
    const dy = h - Y;
    const dz = z - Z;
    thread(X + dx * 0.5, Y + dy * 0.5, Z + dz * 0.5, dx, dy, dz, 0.28, violet, a * 0.64, 3 * i + 1);
    const u = loop(t * 0.79 + i * 0.36);
    glow(X + dx * u, Y + dy * u, Z + dz * u, violet, 0.115, Math.sin(u * Math.PI) * a);
  }
  for (let i = 0; i < 17; i++) {
    const u = loop(t * 0.53 + dice(i, 3));
    const angle = u * 4.3 + i * 2.4;
    const r = (1 - u) * 0.68;
    glow(
      x + Math.cos(angle) * r,
      h + u * 1.23 - 0.65,
      z + Math.sin(angle) * r,
      violet,
      0.047 + 0.04 * dice(i, 6),
      a * Math.sin(u * Math.PI),
      1.37,
    );
  }
}
function horns(_t, _a) {
  for (let j = 0; j < 2; j++) {
    const x = j ? -0.12 : 0.24;
    const y = 2.37;
    const z = j ? -1.27 : 1.09;
    const _s = j ? -1 : 1;
    const beat = j ? pose.commands.value.y : pose.commands.value.x;
    halo(x, y, z, amber, 0.78, beat * 0.53);
    if (beat > 0.04) light(x + 0.11, y + 0.08, z, amber, beat * 0.46, 1.21);
  }
}
function rift(t, a) {
  light(0.23, 1.51, 0, plum, 1.19 * a + 0.32, 2.69);
  halo(0.06, 1.77, 0, plum, 1.84, 0.21 * a);
  for (let i = 0; i < (lodLevel ? 12 : 26); i++) {
    const u = loop(t * (0.62 + dice(i, 4) * 0.34) + dice(i, 7));
    const r = 1 - u * u;
    const theta = 2.4 * i + u * 1.5;
    const x = r * (i % 3 ? -1 : 1) * 1.16;
    const y = 1.92 + Math.sin(theta) * (0.63 + r * 0.76);
    const z = Math.cos(theta) * (0.27 + r * 0.7);
    glow(x, y, z, i % 4 ? plum : violet, 0.042 + 0.08 * dice(i, 6), a * 0.84 * Math.sin(u * Math.PI), 1.2);
    if (i % 4 === 0) thread(x, y, z, -x * 0.81, 0.28, -z * 0.6, 0.19, plum, a * 0.68 * Math.sin(u * Math.PI), i);
  }
}
export const runs = {
  R01: bath,
  R02: quarry,
  R03: souls,
  R04: cellar,
  R05: grinder,
  R06: roots,
  T01: laboratory,
  T02: forge,
  T03: ritual,
  T04: horns,
  T05: rift,
};
