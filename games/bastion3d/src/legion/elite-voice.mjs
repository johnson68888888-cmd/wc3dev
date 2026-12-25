// Sound made visible for the horde's siren and hunter: breath drawn in, fans, flying blades and rings along the ground.
import { groundY } from '../world/heights.ts';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { curve, fx, halo, sheets, spray } from './oak-fx.mjs';
import { BREATH, SLASH, WAVE } from './oak-sheet.mjs';
import { noise, sat } from './stage.mjs';

/** Threads of air and light run into the throat until it gives voice. */
function inhale({ s, h, tip, side, forward, color, shine, solo }, from, to) {
  const k = ease((s - from) / 0.3) * (1 - ease((s - to) / 0.08));
  if (k <= 0.01) return;
  const mouth = tip('Focus');
  halo(mouth, h * 0.13 * k, color, 1.4 * k);
  shine(mouth, 3 * k, h * 0.3);
  for (let i = 0; i < (solo ? 14 : 6); i++) {
    const u = (s * 1.9 + noise(i)) % 1;
    const a = i * 2.399;
    const far = h * (0.35 + 0.55 * noise(i + 9));
    const out = mouth
      .clone()
      .addScaledVector(forward, far)
      .addScaledVector(side, Math.cos(a) * far * 0.8)
      .add(vector(0, Math.sin(a) * far * 0.6, 0));
    const path = (f) => mixV(out, mouth, f).addScaledVector(side, 0.18 * Math.sin(f * 5 + a) * (1 - f));
    curve(path, Math.max(0, u - 0.35), u, 5, h * 0.011, ink(color, 1.5 * k * Math.sin(Math.PI * u)), 0, 0.9);
    fx.vapour(path(u), h * 0.13 * (1 - u) * k, i, 0.3 + 0.5 * u, [0.13, 0.055, 0.21]);
  }
}

/** One pulse of the wail: a standing front of sound that sweeps the fan, dust torn up under it. */
function fan({ local, tip, color, solo, h }, e, age) {
  const u = age / 0.42;
  if (u <= 0 || u >= 1.25) return;
  const half = Math.acos(e.arc);
  const r = 0.9 + (e.r - 0.9) * (1 - (1 - sat(u)) ** 1.6);
  const dim = 1 - ease((u - 0.65) / 0.6);
  const at = (w, rho, y) => {
    const p = local(Math.cos(w) * rho, 0, Math.sin(w) * rho);
    p.y = groundY(p.x, p.z) + y;
    return p;
  };
  // the voice itself, from the throat to the front
  const mouth = tip('Focus');
  for (let j = -1; j <= 1; j++) {
    const end = at(j * half * 0.62, r * 0.92, h * 0.42);
    sheets.plume(
      BREATH,
      e.time * 3 + j,
      0.35 + 0.6 * sat(u),
      ink(color, 0.6 * dim),
      solo ? 10 : 5,
      (f) => mixV(mouth, end, f),
      (f) => 0.12 + r * 0.42 * f,
    );
  }
  for (let j = 0; j < 2; j++) {
    const back = r * (1 - 0.13 * j);
    const tall = h * (0.6 + 0.3 * sat(u)) * (1 - 0.3 * j);
    sheets.strip(
      WAVE,
      e.time * 7 + j * 5.1,
      1 - dim * (1 - 0.4 * j),
      ink(color, 1.35 - 0.4 * j),
      solo ? 30 : 12,
      (f) => {
        const w = half * (2 * f - 1) * (1 - 0.1 * j);
        const ruff = 1 + 0.03 * Math.sin(w * 9 + e.time * 20);
        return [at(w, back * 0.8, 0.12), at(w, back * ruff, tall)];
      },
    );
  }
  for (let i = 0; i < (solo ? 14 : 6); i++) {
    const w = half * (2 * noise(i + e.time * 31) - 1);
    fx.dust(at(w, r * 0.95, 0.15), 0.4 + 0.7 * u, i, 0.15 + 0.7 * sat(u), [0.2, 0.17, 0.2]);
    fx.spark(at(w, r, 0.3 + noise(i) * tallOf(h)), 0.09, 1.6 * dim, color, 1.6);
  }
}
const tallOf = (h) => h * 0.5;

/** A blade of sound in flight: a bright bow across its path, each one turned another way. */
const TILT = [0.75, -0.75, 1.5];
function soundBlade({ local, side, forward, color, h, solo, shine }, i, age, { speed, reach }) {
  const x = 0.7 + age * speed;
  const spent = ease((x - reach + 0.6) / 1.4);
  if (age < 0 || spent >= 1) return;
  const mid = local(x, h * 0.4, 0);
  const across = side
    .clone()
    .multiplyScalar(Math.sin(TILT[i]))
    .add(vector(0, Math.cos(TILT[i]), 0));
  const wide = 0.95 + 0.35 * ease(age / 0.2);
  for (let j = 0; j < 2; j++)
    sheets.strip(SLASH, i * 3.3 + j, 0.1 + 0.8 * spent, ink(color, 1.7 - 0.8 * j), solo ? 16 : 8, (f) => {
      const k = 2 * f - 1;
      const p = mid.clone().addScaledVector(across, k * wide * (1 - 0.2 * j));
      const bow = -0.75 * k * k - 0.5 * j;
      return [
        p.clone().addScaledVector(forward, bow - 0.55 * (1 - k * k)),
        p.clone().addScaledVector(forward, bow + 0.12),
      ];
    });
  for (let k = -1; k <= 1; k++) {
    const p = mid.clone().addScaledVector(across, k * wide * 0.8);
    const tail = p.clone().addScaledVector(forward, -Math.min(2.6, x));
    curve((f) => mixV(p, tail, f), 0, 1, 4, 0.05, ink(color, 1.1 * (1 - spent)), 0, 0.9);
  }
  const low = local(x, 0, 0);
  low.y = groundY(low.x, low.z) + 0.1;
  fx.dust(low, 0.7, i + 5, 0.3, [0.2, 0.17, 0.2]);
  shine(mid, 3 * (1 - spent), 1);
}

/** A ring of sound running out along the ground, broken along its length; `tall` lifts a low curtain on it. */
function ringFront(at, u, reach, color, gain, solo, tall = false) {
  if (u <= 0 || u >= 1) return;
  const r = reach * (1 - (1 - u) ** 2.2);
  const dim = (1 - ease((u - 0.55) / 0.45)) * gain;
  const spot = (w, rho, y) => {
    const p = at.clone().add(vector(Math.cos(w) * rho, 0, Math.sin(w) * rho));
    p.y = groundY(p.x, p.z) + y;
    return p;
  };
  const parts = solo ? 7 : 4;
  for (let k = 0; k < parts; k++) {
    const a = (k / parts) * 6.283 + 0.3 * noise(k + reach);
    const span = (6.283 / parts) * (1.02 + 0.1 * noise(k + 4));
    sheets.strip(WAVE, k * 2.7 + reach, 1 - dim, ink(color, 1.25), solo ? 14 : 8, (f) => [
      spot(a + span * f, Math.max(0, r - 0.5 - 0.3 * u), 0.07),
      spot(a + span * f, r, tall ? 0.95 * (1 - 0.6 * u) * (1 + 0.16 * Math.sin(f * 9 + k)) : 0.1),
    ]);
  }
  for (let i = 0; i < (solo ? 18 : 7); i++) {
    const w = i * 2.399 + reach;
    fx.dust(spot(w, r, 0.12), 0.35 + 0.6 * u, i, 0.15 + 0.75 * u, [0.19, 0.16, 0.18]);
    if (i % 2) fx.spark(spot(w, r, 0.25 + 0.5 * noise(i)), 0.09, 1.7 * dim, color, 1.7);
  }
}

/** The siren's last cry, out of the falling body. */
function lastCry(at, s, color, solo) {
  const heart = at.clone().add(vector(0, 1.7, 0));
  halo(heart, 0.9, color, 2.4 * Math.exp(-s * 5) * (s < 0.7 ? 1 : 0));
  spray(heart, s / 0.6, vector(0, 1, 0), 2.6, color, 5, 'spark', 60);
  ringFront(at, s / 0.42, 5, color, 1, solo, true);
  ringFront(at, (s - 0.14) / 0.42, 4.2, color, 0.7, solo, true);
}

export { fan, inhale, lastCry, ringFront, soundBlade };
