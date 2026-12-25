// Horde combat • boss-effects

import { groundY } from '../world/heights.ts';
import { fault } from './fracture.mjs';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { BILE, GOLD, SOOT } from './oak-aura.mjs';
import { curve, debris, fx, halo, ribbon, sheets, spray } from './oak-fx.mjs';
import { BREATH } from './oak-sheet.mjs';
import { tongue } from './plume.mjs';
import { noise, sat } from './stage.mjs';
import { DIRT, mark, puff, SCORCH, BILE as SLIME, spill } from './stamps.mjs';

const HOAR = [0.102, 0.68, 1];
const SILK = [1, 0.272, 0.29];

function pulseMark(p, hue, hex, gain, size) {
  if (gain <= 0.005) return;
  halo(p, size, hue, gain);
  fx.light(p.clone().add(vector(0, size * 0.28, 0)), hex, 6 * size * size * gain, size * 2.84);
}

function seethe(p, g, r, seed, hue) {
  if (g <= 0) return;
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399 + seed;
    const f = (noise(seed + i) + g * 0.94) % 1;
    const d = r * (0.56 + noise(i + seed) * 0.45) * (0.96 - f * 0.42);
    const q = p.clone().add(vector(Math.sin(a) * d, 0, Math.cos(a) * d));
    q.y = groundY(q.x, q.z) + 0.045;
    const t = q.clone().lerp(p, 0.27);
    t.y = q.y;
    ribbon(q, t, 0.024 + 0.019 * g, ink(hue, (0.39 + 0.98 * g) * g), 0.64, 0.08);
    q.y += 0.35 * ease(f);
    fx.spark(q, 0.085, g * (1 - f), hue, 1.35);
  }
}

// Fissures propagate in order down the line, plates of actual schist lift, fracture and sink back.
function burningRidge(c, e, p, age) {
  const { floor, fw, hue } = c;
  const i = e.order;
  const a = 0.3 + 2.21 * i;
  if (age < 0) {
    seethe(p, ease((age + 0.42) / 0.42), e.r, a, hue);
    return;
  }
  if (age > 1.56) return;
  const g = ease(age / 0.095) * (1 - ease((age - 0.47) / 0.88));
  const q = floor(e.x - 0.81, e.z - 0.15);
  const v = floor(e.x + 0.82, e.z + 0.15);
  ribbon(q, v, 0.17, ink(hue, 1.44 * g));
  fx.ground.strike(p.x, p.z, e.r * 0.79, 0.61, 1 - ease((age - 0.54) / 0.92));
  for (let j = 0; j < 5; j++) {
    const seed = 22 * i + j + 33;
    const s = 0.45 + 0.51 * noise(seed);
    const b = floor(e.x + (noise(seed + 22) - 0.5) * 0.96, e.z + (j - 2) * 0.51);
    const h = (1.12 + 1.66 * noise(seed + 4)) * (1 - Math.abs(j - 2) * 0.19) * g;
    fx.props.basalt.push(b.x, b.y - 0.25, b.z, s, h, s * 0.8, a + j, 0.37, -0.12 + 0.23 * noise(seed + 3), 1.12 * g);
    if (age < 0.7) tongue(b, h * 0.91 + 0.78, 0.58, age / 0.7, seed, ink(hue, 1.45), fw.clone().multiplyScalar(0.34));
  }
  if (i > 0) {
    debris(p, 1.12, age, i * 22);
    spray(p, age / 0.49, fw, e.r, hue, i * 24, 'fire', 18);
  }
  pulseMark(p, hue, c.hex, 1.38 * Math.exp(-age * 6), 1.59);
}

function trialPool(c, p, e, age) {
  if (age < 0 || age > 2.47) return;
  const n = e.order;
  const r = e.r;
  const wet = ease(age / 0.18) * (1 - ease((age - 2.01) / 0.44));
  const flash = Math.exp(-(age % 1) * 6);
  fx.ground.strike(p.x, p.z, 0.88 * r, 0.68, wet);
  spill(p, r * 0.98, 11 + n * 17, age, 1 - ease((age - 1.95) / 0.5), SLIME, 8);
  for (let i = 0; i < 13; i++) {
    const u = (age * 1.6 + noise(i + 12 + n)) % 1;
    const a = 2.399 * i;
    const d = r * (0.17 + 0.78 * noise(i + 20 + n));
    const v = p.clone().add(vector(Math.cos(a) * d, u * (0.62 + 0.57 * flash), Math.sin(a) * d));
    fx.vapour(v, wet * (0.49 + 0.77 * u), i + 25, u, [0.109, 0.192, 0.023]);
    if (i % 3 === 0) fx.drop(v, 0.061 * wet, u, [0.28, 0.45, 0.003]);
    else fx.spark(v, 0.144, wet * (0.743 + 1.26 * flash) * (1 - u), c.hue);
  }
  pulseMark(p, c.hue, c.hex, flash, 1.67);
  spray(p, age / 0.46, c.fw, r * 1.49, c.hue, 99 + n, 'venom', 34);
  for (let j = 0; j < 6; j++) fx.toss(p, j, 41 + n, age, r * 1.01, r * 0.58, 0.18 * wet, 0.91, fx.props.gob);
}

// Flight and collision have identical endpoints. A clot falls with its tail; rock sparks stream behind it.
function trialVolley(c, e, p, age) {
  const hot = e.kind === 'meteor';
  const dt = e.time - e.release;
  const u = 1 + age / dt;
  if (u < -0.44 || age > (hot ? 1.6 : 2.55)) return;
  const { hue, fw, local, hex } = c;
  const seed = e.order * 21 + 9;
  const src = local(...e.origin);
  if (u < 0) {
    const v = ease((0.43 + u) / 0.43);
    const at = hot ? c.tip('Focus') : c.anchor(['Boil3', 'Boil0', 'Boil2'][e.order]);
    halo(at, 0.82, hue, v);
    return;
  }
  const path = (f) => {
    const v = mixV(src, p, f);
    v.y += 4 * f * (1 - f) * (hot ? 2.53 : 3.24);
    return v.addScaledVector(c.side, (e.order - 1) * 0.48 * Math.sin(Math.PI * f));
  };
  if (u < 1) seethe(p, ease(u), e.r, seed, hue);
  volleyFlight(u, path, hot, seed, hue, hex);
  if (age < 0) return;
  if (!hot) return trialPool(c, p, e, age);
  debris(p, e.r, age, seed);
  scorched(p, e.r, age, seed);
  fault(p, age, e.r, hue, seed);
  spray(p, age / 0.51, fw, e.r * 1.76, hue, seed, 'hot', 41);
  fx.ground.strike(p.x, p.z, e.r, 0.74, 1 - ease((age - 0.52) / 0.97));
  pulseMark(p, hue, hex, Math.exp(-age * 7) * 2.8, e.r);
  for (let j = 0; j < 6; j++) {
    const u = age / (0.57 + 0.065 * j);
    if (u < 1)
      tongue(
        p,
        2.93 - j * 0.27,
        1.05,
        u,
        j + seed,
        ink(hue, 1.27),
        vector(0.66 * Math.sin(j * 2.4), 0, 0.66 * Math.cos(j * 2.4)),
      );
  }
}

/** Burnt ground, soil thrown up and smoke standing over it. */
function scorched(p, r, age, seed) {
  mark(SCORCH, p, r * 2.7, seed, age / 1, [2.2, 0.75, 0.2], seed);
  const u = age / 0.5;
  const up = p.clone().add(vector(0, r * 0.7 * ease(u * 1.5), 0));
  mark(DIRT, up, r * (0.9 + 1.7 * ease(u * 1.6)), seed, u, [0.2, 0.14, 0.1]);
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4 + seed;
    const v = (age - 0.05 * i) / 1.3;
    const q = p.clone().add(vector(Math.sin(a) * r * 0.5, r * (0.35 + 0.9 * v), Math.cos(a) * r * 0.5));
    puff(q, r * (0.9 + 1.2 * v), seed + i, v, [0.13, 0.105, 0.095]);
  }
}

function volleyFlight(u, path, hot, seed, hue, hex) {
  if (u < 1.19) {
    const head = sat(u);
    const q = path(head);
    const trail = (f) => path(Math.max(0, u - (1 - f) * (hot ? 0.24 : 0.16)));
    const g = 1 - ease((u - 1) / 0.185);
    if (hot) {
      fx.props.basalt.push(q.x, q.y - 0.26, q.z, 0.78 * g, 0.89 * g, 0.76 * g, u * 7, 1.7 - u * 10, seed, 1.87);
      sheets.plume(BREATH, seed, 0.18, ink(hue, 1.28 * g), 14, trail, (f) => 0.34 + 1.07 * f);
      for (let i = 0; i < 13; i++) {
        const f = i / 13;
        const v = trail(f);
        v.y += (0.42 * noise(seed + i) - 0.22) * (1 - f);
        fx.vapour(v, 0.86 * g * (1.36 - f), seed + i, 0.76 - f * 0.52, SOOT);
        fx.spark(v, 0.156, g * (0.54 + f), GOLD);
      }
    } else {
      fx.props.gob.push(q.x, q.y - 0.18, q.z, 0.92 * g, 0.89 * g, 0.97 * g, seed, -7 * u, seed, 0.95);
      curve(trail, 0, 1, 9, 0.114, ink(hue, 0.58 * g));
      for (let j = 0; j < 9; j++) {
        const v = trail(j / 10);
        v.y -= 0.48 * (1 - j / 9) * noise(j + 65);
        fx.drop(v, 0.092 * g, j / 10, BILE);
      }
    }
    pulseMark(q, hue, hex, 0.87 * g, 0.925);
  }
}

function trialBlast(c, e, p, age) {
  if (age < -0.65 || age > 1.52) return;
  const { hue, hex, fw } = c;
  if (age < 0) {
    const f = 1 + age / 0.65;
    seethe(p, f, e.r, 19, hue);
    halo(p, 2, hue, f * f);
    for (let i = 0; i < 5; i++) {
      const q = p.clone().add(vector(0.53 * Math.sin(i * 2.4), 0, 0.53 * Math.cos(i * 2.4)));
      tongue(q, f * 1.4, 0.45, (i * 0.31 + f * 0.63) % 1, i, ink(hue, f), null);
    }
    return;
  }
  fault(p, age, e.r, hue, 21);
  pulseMark(p, hue, hex, 2.6 * Math.exp(-age * 6), 2.52);
  spray(p, age / 0.645, fw, e.r * 1.57, hue, 75, 'spark', 57);
  for (let j = 0; j < 12; j++) {
    const u = age / (0.56 + j * 0.033);
    const a = j * 2.399;
    const d = (j % 4) * 0.39;
    if (u < 1)
      tongue(
        p.clone().add(vector(Math.sin(a) * d, 0, Math.cos(a) * d)),
        5.2 - d * 2.15,
        1.33,
        u,
        18 + j,
        ink([1, 0.44, 0.043], 1.2),
        vector(0.3 * Math.sin(a), 0, 0.3 * Math.cos(a)),
      );
  }
}

function trialShock(c, e, _p, age) {
  if (age < -0.1 || age > 1.06) return;
  const hot = c.id === 'F02';
  const u = sat((age + 0.1) / 0.59);
  const hue = c.hue;
  const wet = hot ? 0 : 0.86;
  // Broken pressure fronts travel the same five bands as the hit test.
  for (let j = 0; j < 38; j++) {
    const a = j * 2.399;
    const h = noise(j + 63);
    const l = u * e.outer * (1 - 0.07 * h);
    const b = c.floor(e.x + Math.sin(a) * l, e.z + Math.cos(a) * l);
    const life = 1 - ease((age - 0.45) / 0.5);
    const d = vector(Math.sin(a), 0.03, Math.cos(a));
    if (j % 3)
      fx.dust(b, (0.72 + h * 0.81) * u * life, j + 6, 0.12 + 0.8 * u, hot ? [0.29, 0.17, 0.07] : [0.14, 0.235, 0.035]);
    shockDebris(hot, j, b, u, life, wet);
    if (j % 2 === 0) fx.toss(b, j, 13, Math.max(0, age) * 0.53, 1.26, 1.14, 0.177 * life, wet);
    b.y += 0.24 * h;
    fx.spark(b, 0.29, life * 1.07, hue);
    if (j % 3 === 1) tongue(b, 0.57 + h * 0.7, 0.57, u * 0.71 + h * 0.12, j, ink(hue, 0.78 * life), d);
  }
}

export { burningRidge, HOAR, pulseMark, SILK, seethe, trialBlast, trialPool, trialShock, trialVolley };

function shockDebris(hot, j, b, u, life, wet) {
  if (!hot && j % 3 === 0) {
    fx.props.gob.push(
      b.x,
      b.y + 0.25 * Math.sin(Math.PI * u),
      b.z,
      0.73 * life,
      0.46 * life,
      0.73 * life,
      j,
      u * 4,
      j,
      wet,
    );
  }
}
