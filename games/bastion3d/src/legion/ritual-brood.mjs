// The breath of the cocoon and of the sleeping wyrm: blood, silk and souls.
import * as T from 'three/webgpu';
import { PIERCE, RISE, ROUSE } from '../data/rise.ts';
import { dice } from '../fx/cards.ts';
import { bell, ease, tones } from './geometry.mjs';
import { ash } from './ritual-dust.mjs';
import { seam } from './ritual-props.mjs';
import paths from './sockets.json';
import { glow, halo, light, lodLevel, loop, pose, puff, thread } from './works-air.mjs';

const both = [-1, 1];
const silk = [0.62, 0.54, 0.46];
const blood = [0.42, 0.016, 0.02];
const violet = [0.69, 0.17, 1.55];
const p = new T.Vector3();

/** Threads strung across the seam: they stretch, thin and part one by one, and their ends drop. */
function strands(e) {
  const { size, base } = RISE.F04;
  if (e < 0 || e > 1.3) return;
  const open = seam(e);
  for (let i = 0; i < 14; i++) {
    const y = (0.12 + 0.76 * dice(i, 11)) * size;
    const r = size * 0.3 * Math.sqrt(Math.max(0.05, 1 - ((y / size - base) / 0.52) ** 2));
    const part = 0.22 + 0.7 * dice(i, 5);
    const wide = r * Math.sin(open * 1.2) * 1.15;
    const x = r * Math.cos(open * 0.8);
    const torn = ease((e - part) / 0.2);
    // a slanted thread sags in two halves, each hanging from its own side
    const slant = (dice(i, 17) - 0.5) * 1.6;
    const sag = 0.12 + 0.35 * wide * dice(i, 13) + 1.3 * torn;
    const len = wide * (1 - 0.85 * torn);
    const k = 0.6 * (1 - ease((e - part - 0.35) / 0.4));
    for (const s of both)
      thread(
        x,
        y + s * slant * 0.5 - sag / 2,
        s * (wide - len / 2),
        0.05,
        -sag - s * slant * 0.5,
        -s * len,
        0.05 + 0.05 / (1 + wide),
        silk,
        k,
        i,
      );
  }
}
function pulse(k) {
  const { size } = RISE.F04;
  for (let i = 0; i < 6; i++) {
    const x = size * 0.27 * (1 - 2 * (i / 5 - 0.45) ** 2);
    halo(x, (0.2 + i * 0.12) * size, 0, tones.F04, 0.9, k * 0.5);
  }
  light(size * 0.42, size * 0.45, 0, tones.F04, k * 5, 4.5);
}
/** Where each claw comes through, m. */
const WOUNDS = { a1: [2.3, 3.4, 1], a0: [2.35, 2.6, -0.95], b1: [0.6, 3, 2.25], b0: [0.5, 3.6, -2.2] };
/** It sprays, then weeps. */
function wound([x, y, z], r) {
  const l = Math.hypot(x, z);
  for (let i = 0; i < 8; i++) {
    const u = r / (0.5 + 0.4 * dice(i, 3));
    const v = (0.7 + 1.6 * dice(i, 7)) * Math.min(u, 1);
    puff(
      x + (x / l) * v,
      y + v * 0.25 - u * u * 0.9,
      z + (z / l) * v + (dice(i, 9) - 0.5) * v,
      blood,
      0.4 + 0.8 * u,
      i,
      u,
    );
  }
  const drop = loop(r * 1.1);
  thread(x, y - 0.25 - drop * drop * 2.4, z, 0, -0.35, 0, 0.06, blood, 0.9 * (1 - drop), 3);
}
export function matron(_t, a) {
  const { wake, exit, beat } = pose.clock;
  // light behind the seam, in time with the heart
  pulse(a * (1 - ease(exit / 0.3)) * pose.raise * (0.16 + beat * 0.5));
  if (exit < 0)
    for (const [name, at] of Object.entries(WOUNDS)) if (wake > PIERCE[name]) wound(at, wake - PIERCE[name]);
  // the shell gives: a gush of warm mist rolls out over the ground
  for (let i = 0; i < (lodLevel ? 12 : 24); i++) {
    const u = (exit - 0.14 - dice(i, 4) * 0.4) / (1 + dice(i, 6) * 0.7);
    if (u <= 0 || u >= 1) continue;
    const s = dice(i, 2) * 2 - 1;
    const y = (0.4 + 3.6 * dice(i, 8)) * (1 - u) ** 1.5 + 0.2;
    puff(1.6 + 3.4 * u ** 0.6, y, s * (0.7 + 2.6 * u), i % 3 ? blood : ash, 0.9 + 1.7 * u, i, u);
  }
  strands(exit);
}

const MAWS = ['Maw2', 'Maw0', 'Maw1'];
function maw(j) {
  const [bone, x, y, z] = paths.F06.body[MAWS[j]];
  return pose.frame.worldToLocal(pose.root.getObjectByName(bone).localToWorld(p.set(x, y, z)));
}
/** Souls spiral up out of the ground into a mouth. */
function drink({ x, y, z }, j, t, thirst) {
  if (thirst < 0.02) return;
  for (let i = 0; i < (lodLevel ? 6 : 10); i++) {
    const u = loop(t * (0.4 + 0.2 * dice(i, 5)) + dice(i + 9 * j, 4));
    const f = u * 4.6 + i * 2.4;
    const w = (1 - u) ** 1.4 * (1.4 + 1.6 * dice(i, 2));
    const X = x + w * (0.8 + 0.5 * Math.cos(f));
    const Y = y * (0.1 + 0.9 * u) + 0.5 * Math.sin(Math.PI * u);
    const Z = z + w * Math.sin(f);
    const heat = thirst * Math.sin(u * Math.PI);
    thread(X, Y, Z, -w * 0.4, 0.55, -w * 0.3 * Math.sin(f), 0.17, violet, heat * 1.5, i);
    glow(X, Y, Z, violet, 0.08, heat * 1.8);
  }
}
/** The slam drives a ring of souls before it. */
function ring(r) {
  if (r <= 0 || r >= 0.8) return;
  const n = lodLevel ? 16 : 26;
  const far = 1.2 + 9 * r * (1 - 0.4 * r);
  for (let i = 0; i < n; i++) {
    const g = (i / n) * Math.PI * 2;
    const x = Math.cos(g);
    const z = Math.sin(g);
    thread(2 + x * far, 0.35, z * far, -z * 0.9, 0.5, x * 0.9, 0.3, violet, 1.3 * (1 - r / 0.8), i);
  }
}
export function wyrm(t, a) {
  if (!pose.awake) return;
  const { wake, exit, age } = pose.clock;
  const spent = a * (1 - ease((exit - 2.8) / 0.8)) * (exit < 0 ? 1 : 0.4);
  for (const [j, at] of ROUSE.entries()) {
    const face = maw(j);
    // the head about to wake draws the most
    drink(face, j, t, spent * (0.3 * ease((age - 3) / 2) + bell(wake, at - 0.9, at - 0.1, at + 0.3, at + 1.2)));
    const up = ease((wake - at) / 0.5);
    const flare = bell(wake, at, at + 0.12, at + 0.3, at + 0.9);
    if (exit < RISE.F06.exit) halo(face.x, face.y, face.z, violet, 0.7 + flare, up * 0.18 + flare * 0.7);
    light(face.x + 0.6, face.y, face.z, tones.F06, up * 0.8 + flare * 3, 4);
  }
  ring(exit - 1.4);
}
