// Horde combat • silk-rupture

import { solarShake } from '../render/time-grade.ts';
import { groundY } from '../world/heights.ts';
import { pulseMark, SILK } from './boss-effects.mjs';
import { bell, ease, ink, mixV, vector } from './geometry.mjs';
import { fx, halo, sheets, spray } from './oak-fx.mjs';
import { BREATH, WAVE } from './oak-sheet.mjs';
import { ichor, spun, threadPath, wrapVictim } from './silk-surface.mjs';
import { bossBook, noise, sat } from './stage.mjs';
import { silkLift } from './timing.mjs';

// Sample both ends of a torn thread so the two loose tips snap away from the same break.
function sever(c, path, width, tint, j, n, life = 1) {
  const age = c.age - noise(j + 182) * 0.053;
  if (age <= 0) {
    threadPath(path, width, tint, life, j, n);
    return;
  }
  const u = sat(age / (0.33 + 0.24 * noise(j + 46)));
  if (u >= 1) return;
  const split = 0.29 + 0.42 * noise(j + 51);
  const left = (1 - u) ** 3;
  for (let i = 0; i < 2; i++) {
    const a = i ? 1 : 0;
    const end = (f) => {
      const q = path(a + (split - a) * f * left);
      q.y += f * (Math.sin(u * 5) * 0.47 - 0.77 * u * u);
      return q.addScaledVector(c.side, (i ? 1 : -1) * Math.sin(u * 5) * f * 0.39);
    };
    threadPath(end, width, tint, life * (1 - u), j, Math.ceil(n / 2));
  }
}

function suspendPrey(c) {
  const { t, s, age, drill, squeeze } = c;
  if (t < s.catchAt || t > s.seconds) return;
  const targets =
    drill?.states ??
    bossBook.F04.targets.map(([x, z], i) => ({
      x,
      z,
      y: silkLift(i) * ease((t - s.catchAt) / 0.92) * (1 - sat(age / s.fall) ** 2),
      hp: 1,
    }));
  const wrap = ease((t - s.catchAt) / 0.49);
  for (const [i, state] of targets.entries()) {
    if (!state.hp || Math.hypot(state.x - s.range, state.z) > s.r) continue;
    const ground = c.floor(state.x, state.z);
    const a = ground.clone();
    a.y += 1.01 + state.y;
    preyImpact(age, wrap, a, i, t, squeeze, c, state, s);
    if (age >= 0 && age < 0.48) {
      const point = ground.clone();
      point.y += 1.01 + silkLift(i);
      spray(point, age / 0.42, c.fw, 3.55, ichor, 43 + i, 'blood', 26);
      fx.vapour(point, 1.6 + age * 3, i, age / 0.52, [0.32, 0.004, 0.031]);
      halo(point, 1.27, SILK, 2.35 * Math.exp(-age * 13));
    }
    preyFall(age, s, ground, c, i);
  }
}

function preyImpact(age, wrap, a, i, t, squeeze, c, state, s) {
  if (age < 0.17) {
    const shell = wrap * (1 - ease(age / 0.093));
    if (shell > 0.01) wrapVictim(a, i, t, shell, squeeze);
    const n = c.arms.length;
    const base = Math.round((Math.atan2(state.z, state.x - s.range) / (2 * Math.PI) + 1) * n);
    for (let j = 0; j < 3; j++) {
      const knot = c.arms[(base + j - 1) % n](0.78 + 0.073 * j);
      const path = (f) => {
        const q = mixV(a, knot, f);
        q.y -= 0.21 * Math.sin(f * Math.PI) * (1 - squeeze);
        return q.addScaledVector(c.side, (j - 1) * 0.17 * Math.sin(Math.PI * f));
      };
      sever(c, path, 0.076, spun, i * 14 + j, 9, wrap);
    }
  }
}

function preyFall(age, s, ground, c, i) {
  if (age > s.fall) {
    const u = age - s.fall;
    const fade = 1 - ease((u - 0.45) / 0.6);
    spray(ground, u / 0.37, c.fw, 1.68, ichor, 12 + i, 'blood', 15);
    for (let j = 0; j < 3; j++) {
      const a = j * 2.399 + i;
      const path = (f) => {
        const q = ground.clone().add(vector(Math.sin(a) * f, 0, Math.cos(a) * f));
        q.y += 0.056 + 0.22 * (1 - f) + 0.057 * Math.sin(f * 18 + j);
        return q;
      };
      threadPath(path, 0.05, spun, fade, j, 9);
    }
  }
}

function tearSilk(c) {
  const { p, age, fw, side, solo, s } = c;
  const q = p.clone();
  q.y += 2.78;
  const flash = Math.exp(-age * 9);
  if (solo)
    solarShake
      .set(0.44 * Math.sin(age * 83), Math.cos(age * 65), Math.sin(age * 73))
      .multiplyScalar(0.315 * Math.exp(-age * 6));
  pulseMark(q, [1, 0.058, 0.081], 0xff1534, 4.63 * flash, 3.41);
  fx.ground.strike(p.x, p.z, s.r, 0.98, 1 - ease((age - 0.41) / 1.09));
  spray(q, age / 0.69, fw, 6.84, ichor, 25, 'blood', 61);
  if (age > 0.94) return;
  const radius = s.r * 1.66;
  for (let i = 0; i < (solo ? 32 : 14); i++) {
    const angle = i * 2.399 + noise(i) * 0.73;
    const u = age / (0.39 + 0.5 * noise(i + 23));
    if (u >= 1) continue;
    const d = vector(Math.sin(angle), noise(i + 35) * 1.52 - 0.44, Math.cos(angle)).normalize();
    const path = (f) => {
      const k = Math.max(0, u - 0.32 * f);
      const v = q.clone().addScaledVector(d, radius * (1 - (1 - k) ** 3) * (0.79 + 0.53 * noise(i + 25)));
      v.y += 1.26 * k - 4.16 * k * k;
      return v.addScaledVector(side, 0.23 * Math.sin(13 * f + angle + 7 * u) * f);
    };
    const head = path(0);
    const g = (1 - u) ** 2;
    threadPath(path, 0.078 + 0.083 * noise(i + 2), i % 3 ? ichor : spun, g, i, 11);
    if (i % 2) fx.streak(head, d, 2.81 * g, 0.075, u, ink(SILK, g * 2.17), i);
    fx.spark(head, 0.17, g * 1.87, SILK);
    const ring = (f) => {
      const a = angle + f * 0.64;
      const r = (1 - (1 - u) ** 4) * radius * (1 + 0.13 * Math.cos(i));
      const pt = p.clone().add(vector(Math.cos(a) * r, 0, Math.sin(a) * r));
      pt.y = groundY(pt.x, pt.z) + 0.14 + 0.34 * Math.sin(f * Math.PI);
      return pt;
    };
    if (i % 3 === 0) sheets.plume(WAVE, i, u, ink(ichor, 1.52 * g), 14, ring, (f) => 0.56 * Math.sin(f * Math.PI));
    if (i % 2 === 0) fx.vapour(ring(0.5), 1.93 + 2 * u, i, u, [0.23, 0.003, 0.015]);
  }
}

// Two main threads shear past each other as the hands whip apart.
function cutAcross(c) {
  const { age, p, side, fw } = c;
  if (age > 0.52) return;
  for (const sign of [-1, 1]) {
    const u = age + sign * 0.015;
    const go = ease((u + 0.135) / 0.198);
    const gain = bell(u, -0.123, 0.013, 0.037, 0.36);
    if (gain < 0.002) continue;
    const line = (f) => {
      const v = go * f;
      const x = (v - 0.5) * 10.54;
      const q = p
        .clone()
        .addScaledVector(fw, x)
        .addScaledVector(side, sign * 0.37 * Math.sin(v * Math.PI));
      q.y += 2.83 + sign * (x * 0.49 + 0.29 * Math.sin(v * 4));
      return q;
    };
    for (let j = 0; j < 4; j++) {
      const path = (f) => {
        const q = line(f);
        q.y += sign * (j - 1) * (0.05 + 0.26 * (1 - f)) * Math.sin(f * 3.02);
        return q;
      };
      threadPath(path, j ? 0.065 : 0.32, j ? ichor : SILK, gain, j, 14);
      if (j === 0) {
        sheets.plume(
          BREATH,
          51 + sign,
          0.16,
          ink(ichor, 2.82 * gain),
          22,
          path,
          (f) => gain * (0.61 + 1.44 * Math.sin(f * Math.PI)),
        );
        fx.spark(path(0.5), 2.1, gain * 2.9, SILK);
      }
    }
  }
}

export { cutAcross, sever, suspendPrey, tearSilk };
