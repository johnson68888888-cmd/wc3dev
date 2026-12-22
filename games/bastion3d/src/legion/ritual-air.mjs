// Bone embers climb into the visor. Silk leaks from the stitches. Soul fire feeds three jaws.
// A snapped iron link sheds a short shower that falls into the dust at the mouth of the cell.
import { dice } from '../fx/cards.ts';
import { bell, ease, tones } from './geometry.mjs';
import { glow, halo, light, lodLevel, loop, pose, puff, thread } from './works-air.mjs';

const iron = [1.9, 0.61, 0.108];
const silk = [1.7, 0.13, 0.22];
const ash = [0.27, 0.215, 0.19];
const souls = [
  [0.09, 0.69, 1.7],
  [1.53, 0.07, 0.01],
  [0.69, 0.17, 1.55],
];

function embers(t, a) {
  const gold = tones.F02;
  const lift = ease((pose.progress - 0.57) / 0.41);
  const { x: face, y, z: center } = pose.eyes;
  const flash = bell(pose.age, 0, 0.31, 0.4, 0.83);
  for (let i = 0; i < (lodLevel ? 7 : 21); i++) {
    const u = loop(t * 0.53 + dice(i, 4));
    const s = i % 2 ? 1 : -1;
    const x = 0.55 + 0.57 * Math.sin(u * Math.PI + i * 0.31);
    const z = s * (1 - u) * (1.5 + dice(i, 2) * 0.63);
    const k = a * Math.sin(Math.PI * u);
    glow(x, y * u, z, gold, 0.047 + 0.056 * dice(i, 7), k * 1.73, 1.62);
    if (i % 3 === 0) thread(x, y * u, z, 0.04, 0.56, -s * 0.37, 0.085, gold, k, i);
  }
  const fire = a * (lift + flash * 2.6);
  if (pose.age < 0) for (const side of [-1, 1]) glow(face + 0.02, y, center + side * 0.062, gold, 0.099, fire * 2.8);
  halo(face, y, center, gold, 0.88, fire * 0.43);
  light(face + 0.37, y, center, gold, fire * 2, 3);
}

function stitches(t, a) {
  const beat = pose.beat;
  const cut = bell(pose.age, 0, 0.1, 0.19, 0.68);
  const h = pose.size;
  for (let i = 0; i < 9; i++) {
    const u = (i + 0.35 * dice(i, 19)) / 9;
    const z = 0.065 * Math.sin(17 * u + t * 2);
    const x = (0.331 - 0.63 * (u - 0.44) ** 2) * h;
    const y = (0.105 + u * 0.86) * h * (1 - 0.67 * cut * u);
    const s = i % 2 ? 1 : -1;
    const k = a * (0.19 + beat * 0.62 + cut * 1.22);
    glow(x, y, z, silk, 0.12 + cut * 0.1, k, 1.73);
    thread(x, y, z, -0.46 * cut, (0.5 - dice(i, 23)) * cut, s * (0.23 + cut * dice(i, 8) * 1.68), 0.048, silk, k, i);
    if (cut > 0) puff(x + cut * 0.54, y, s * cut * 0.88, tones.F04, 0.91, i, pose.age * 1.6);
  }
  halo(h * 0.32, h * 0.5, 0, tones.F04, 2.36, a * (beat + cut) * 0.81);
  light(h * 0.39, h * 0.5, 0, tones.F04, (beat + cut) * 3 * a, 3.25);
}

function soulStream(t, a) {
  for (let j = 0; j < 3; j++) {
    const s = j - 1;
    const k = pose.awake[j] * a;
    if (!k) continue;
    const { x, y, z } = pose.jaws[j];
    const c = souls[j];
    halo(x, y, z, c, 1.62, k);
    glow(x, y, z, c, 0.3, 2.23 * k);
    for (let i = 0; i < (lodLevel ? 3 : 8); i++) {
      const u = loop(t * (0.58 + 0.19 * dice(i, 5)) + dice(i + 9 * j, 4));
      const f = u * 4.2 + i * 2.4;
      const w = (1 - u) * (0.56 + 0.82 * dice(i, 2));
      const heat = k * Math.sin(u * Math.PI);
      const X = x + w * (1.46 + Math.sin(f));
      const Z = z + w * (s + Math.cos(f));
      thread(X, u * y, Z, -0.31, 0.67, -w * 0.55, 0.19, c, heat * 1.7, i);
      glow(X, u * y, Z, c, 0.084, heat * 2);
    }
  }
  const flash = bell(pose.age, 0, 0.2, 0.39, 0.75);
  light(1.38, 2.3, 0, tones.F06, a * (1 + flash * 4), 4);
}

function ironFall(t, a) {
  const r = pose.age;
  const hit = bell(r, 0.04, 0.14, 0.17, 0.56);
  const k = a * (pose.beat + hit * 3);
  const y = pose.size * 0.33;
  const x = pose.size * 0.39;
  halo(x, y, 0, iron, 1.75, k);
  light(x + 0.51, y, 0, iron, 1.75 * k, 3.31);
  for (let i = 0; i < (lodLevel ? 6 : 24); i++) {
    const u = r < 0 ? loop(t * 1.9 + dice(i, 8)) : Math.max(0, r - 0.14 * dice(i, 9)) * 1.36;
    if (u >= 1) continue;
    const s = i % 2 ? 1 : -1;
    const v = (0.35 + dice(i, 3)) * u;
    const h = y + (hit ? 1.93 : 0.49) * v - u * u * 2.51;
    if (h > 0) glow(x + v * 0.94, h, s * v * 1.42, iron, 0.065, k * (1 - u) * 1.35, 1.83);
  }
}
const runs = { F02: embers, F04: stitches, F06: soulStream, F08: ironFall };
export function air(t, a) {
  runs[pose.id](t, a);
  const r = pose.age;
  if (r < 0 || r > 1.36) return;
  for (let i = 0; i < (lodLevel ? 4 : 13); i++) {
    const u = (r - dice(i, 5) * 0.28) * 0.94;
    if (u < 0 || u > 1) continue;
    const s = i % 2 ? 1 : -1;
    puff(0.85 + u * (1 + dice(i, 9) * 3), 0.17 + u * 0.41, s * (0.48 + u * 2 * dice(i, 4)), ash, 1.32, i, u);
  }
}
