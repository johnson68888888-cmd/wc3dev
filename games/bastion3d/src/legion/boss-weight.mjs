// What gives the bosses' plain skills their weight: the warden's broken shackle, the matriarch's needles and lines.
import { groundY } from '../world/heights.ts';
import { ironLine } from './chains.mjs';
import { split } from './elite-skills.mjs';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { curve, debris, fx, halo, sheets, spray } from './oak-fx.mjs';
import { BREATH, WAVE } from './oak-sheet.mjs';
import { active, noise, sat } from './stage.mjs';
import { BILE, DIRT, GORE, mark, puff, SCORCH, spill } from './stamps.mjs';

const IRON = [1, 0.27, 0.05];
const turned = (v, a) =>
  vector(v.x * Math.cos(a) + v.z * Math.sin(a), 0, v.z * Math.cos(a) - v.x * Math.sin(a)).normalize();

/** What the blow leaves where it landed: burnt soil, bile, grit in the air and dust rolling on ahead. */
function quarry(p, mid, fw, age) {
  mark(SCORCH, p, 5, 3, age / 0.9, [2.2, 0.75, 0.2], 0.7);
  spill(p, 1.5, 41, age, 1 - ease((age - 0.95) / 0.35), BILE, 9);
  mark(DIRT, mid, 2 + 3.4 * ease(age / 0.35), 5, age / 0.5, [0.2, 0.145, 0.1]);
  for (let i = 0; i < 6; i++) {
    const v = (age - 0.04 * i) / 1.25;
    const q = p.clone().addScaledVector(turned(fw, (i - 2.5) * 0.3), 1.2 + 3 * ease(v * 1.6));
    puff(q.add(vector(0, 0.6 + v, 0)), 1.8 + 1.8 * v, i + 3, v, [0.19, 0.155, 0.12]);
  }
}

/** The shackle bursts on the fist: pressure and bile go on through, the ground tears in a fan, links fly. */
function shackleBurst(c, p, age) {
  if (age < 0 || age > 1.35) return;
  const solo = active.length < 5;
  const { fw, side, hue } = c;
  const mid = p.clone().add(vector(0, 1.3, 0));
  halo(mid, 1.5, IRON, 2 * Math.exp(-age * 9));
  spray(mid, age / 0.5, fw, 4.6, IRON, 31, 'spark', solo ? 80 : 34);
  spray(mid, age / 0.7, fw, 4, hue, 57, 'venom', solo ? 60 : 26);
  for (const a of [-0.5, 0, 0.5]) {
    const way = turned(fw, a);
    split({ solo }, p, way, turned(way, 1.571), a ? 4 : 5.8, age - Math.abs(a) * 0.08, 0.85);
  }
  debris(p, 2.1, age, 88, 0.2, solo);
  quarry(p, mid, fw, age);
  const u = age / 0.34;
  if (u < 1)
    for (let j = 0; j < 2; j++) {
      // one torn front of pressure and its echo, open to the side it came from
      const r = 1 + (3.9 - j) * (1 - (1 - u) ** 2);
      const at = (w, k, y) => {
        const q = p.clone().addScaledVector(turned(fw, w), r * k);
        q.y = groundY(q.x, q.z) + y;
        return q;
      };
      sheets.strip(WAVE, 4 + j * 3, ease(u) * 0.95, ink(hue, 1.15 - 0.4 * j), solo ? 22 : 10, (f) => {
        const w = 1.9 * (f - 0.5);
        return [at(w, 0.72, 0.1), at(w, 1, 2.1 - 1.1 * u)];
      });
    }
  const gone = ease((age - 0.75) / 0.4);
  if (gone >= 1) return;
  for (let i = 0; i < 6; i++) {
    const way = turned(fw, (noise(i + 3) - 0.5) * 2.3);
    const far = (2.4 + 3 * noise(i)) * (1 - (1 - sat(age / 0.6)) ** 2);
    const o = mid.clone().addScaledVector(way, far);
    o.y = Math.max(groundY(o.x, o.z) + 0.1, mid.y + (2.6 + 2 * noise(i + 7)) * age - 7.5 * age * age);
    const spin = i * 2 + Math.min(age, 0.65) * 13;
    const half = way.multiplyScalar(Math.cos(spin)).addScaledVector(side, Math.sin(spin)).multiplyScalar(0.42);
    ironLine((f) => o.clone().addScaledVector(half, 2 * f - 1), 4, i, 0.5 * (1 - gone));
  }
}

/** A needle stands where it struck, its thread still humming, until it dissolves into blood. */
function needleStands(e, src, p, age, hue) {
  if (age < 0 || age > 0.95) return;
  const live = 1 - ease((age - 0.55) / 0.4);
  const back = src.clone().sub(p).normalize();
  const top = p.clone().addScaledVector(back, 1.75);
  curve((f) => mixV(p, top, f), 0, 1, 3, 0.13 * live, ink([1, 0.5, 0.45], 1.8 * live), 0, 0.5);
  const hum = (f) => {
    const q = mixV(top, src, f * 0.55);
    q.y += 0.08 * Math.sin(age * 70 + f * 9) * live - 0.5 * Math.sin(Math.PI * f) * (1 - live);
    return q;
  };
  curve(hum, 0, 1, 7, 0.04, ink(hue, 1.1 * live), 0, 0.95);
  fx.ground.strike(p.x, p.z, e.r * 0.7, 0.5, live);
  spill(p, e.r * 0.75, e.order * 13 + e.z, age, live, GORE, 3);
  spray(p, age / 0.5, vector(0, 1, 0), e.r * 1.4, hue, 15 + e.order * 7, 'blood', 26);
  for (let i = 0; i < 4; i++) {
    const q = p.clone().add(vector(noise(i) - 0.5, 0.2 + 0.9 * age, noise(i + 5) - 0.5));
    fx.vapour(q, 0.9, i + e.order, 0.12 + 0.85 * sat(age), [0.3, 0.02, 0.03]);
  }
}

/** Blood drawn home along a line: thick pulses that run from the victim to the hand. */
function bloodRuns(line, time, gain, hue) {
  if (gain <= 0.01) return;
  sheets.plume(
    BREATH,
    3.7,
    0.24,
    ink(hue, 0.85 * gain),
    18,
    (f) => line(1 - f, 0),
    () => 0.46,
  );
  for (let i = 0; i < 4; i++) {
    const f = 1 - ((time * 1.9 + i * 0.25) % 1);
    curve((k) => line(sat(f + 0.13 * (1 - k)), 0), 0, 1, 4, 0.3, ink([1, 0.1, 0.08], 1.6 * gain), 0, 0.95);
    fx.drop(line(f, 0).add(vector(0, -0.15, 0)), 0.16 * gain, 0.2, [0.4, 0.012, 0.015]);
  }
}

export { bloodRuns, needleStands, shackleBurst };
