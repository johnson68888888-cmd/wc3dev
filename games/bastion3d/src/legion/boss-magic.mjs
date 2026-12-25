// Horde combat • boss-magic
import { pulseMark, SILK } from './boss-effects.mjs';
import { bloodRuns, needleStands } from './boss-weight.mjs';
import { trialBreath } from './dragon-breath.mjs';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { SOUL } from './oak-aura.mjs';
import { curve, fx, halo, sheets, spray } from './oak-fx.mjs';
import { SLASH, WAVE } from './oak-sheet.mjs';
import { noise, sat } from './stage.mjs';

// The spider remains planted. Threads follow the launching wrist until the blood lines have reeled in.
function trialSilk(c, e, p, age) {
  const reel = e.kind === 'tether';
  const u = (c.time - e.release) / (e.time - e.release);
  if (u < -0.93 || age > (reel ? 1.1 : 0.95)) return;
  const { hue, side, fw, local, tip } = c;
  const { hand, src, seed } = threadOrigin(e, reel, tip, local);
  const aim = p.clone();
  aim.y += 1.22;
  if (u < 0) {
    threadSignal(reel, e, tip, hand, u, c);
    return;
  }
  threadAim(reel, age, c, e, aim);
  const head = sat(u);
  const lo = reel ? 0 : Math.max(0, u - 0.38);
  const g = 1 - ease((age - (reel ? 0.76 : 0)) / (reel ? 0.3 : 0.12));
  const line = (f, k) => {
    const q = mixV(src, aim, f);
    const envelope = Math.sin(f * Math.PI);
    const a = 18 * f - 13 * c.time + seed + k * 2.094;
    q.y += envelope * (reel ? -0.22 * (1 - ease(u)) + 0.121 * Math.sin(a) : 0.32);
    return q.addScaledVector(side, envelope * (reel ? 0.151 * Math.cos(a) : 0.06 * e.z));
  };
  drawThread(g, reel, line, head, hue, c, lo, seed, u);
  if (reel) bloodRuns(line, c.time, g * ease((age + 0.02) / 0.1), hue);
  else needleStands(e, src, p, age, hue);
  if (age < 0) return;
  const b = age / (reel ? 0.47 : 0.27);
  spray(aim, b, fw, 1.29, hue, seed, 'blood', reel ? 23 : 10);
  reelThread(reel, age, g, aim);
  halo(aim, 0.67, hue, Math.exp(-age * 13));
}

function threadAim(reel, age, c, e, aim) {
  if (reel && age >= 0) {
    const st = c.states[e.z > 0 ? 2 : 1] ?? e;
    const q = c.floor(st.x, st.z);
    aim.copy(q);
    aim.y += 1.15;
  }
}

function threadOrigin(e, reel, tip, local) {
  const seed = e.z > 0 ? 7 : 2;
  const hand = reel ? (e.z > 0 ? 'FocusL' : 'FocusR') : e.origin[2] > 0 ? 'FocusL' : 'FocusR';
  const src = reel ? tip(hand) : local(...e.origin);
  return { hand, src, seed };
}

function threadSignal(reel, e, tip, hand, u, c) {
  if (reel || Math.abs(e.z) > 1) {
    const q = tip(hand);
    halo(q, reel ? 1.27 : 0.89, SILK, ease(1 + u) * 1.13);
    fx.light(q, c.hex, 5.8 * ease(1 + u), 2.46);
  }
}

function drawThread(g, reel, line, head, hue, c, lo, seed, u) {
  if (g > 0.001) {
    if (reel) {
      threadSpark(line, head, hue, g, c);
    } else {
      if (head > lo) {
        const streak = (f) => line(lo + (head - lo) * f, 0);
        sheets.plume(SLASH, seed, 0.095, ink(hue, 1.51 * g), 9, streak, (f) => 0.057 + 0.239 * f);
        const v = line(head, 0);
        const dir = v
          .clone()
          .sub(line(head - 0.034, 0))
          .normalize();
        fx.streak(v, dir, 0.47, 0.049, 0.01, ink([1, 0.67, 0.53], 1.37 * g), seed);
      }
      curve((f) => line(f, 0), lo, head, 9, 0.088, ink(hue, 1.51 * g));
      curve((f) => line(f, 0), Math.max(0, u - 0.124), head, 4, 0.041, ink([1, 0.76, 0.52], g * 1.81));
    }
    halo(line(head, 0), reel ? 0.51 : 0.42, SILK, g * 1.45);
  }
}

function threadSpark(line, head, hue, g, c) {
  for (let j = 0; j < 3; j++)
    curve((f) => line(f, j), 0, head, 23, j === 0 ? 0.093 : 0.049, ink(j ? SILK : hue, 1.14 * g), 0, 0.19);
  for (let j = 0; j < 12; j++) {
    const f = (noise(j + 2) + 7 - ((c.time * 1.34) % 1)) % 1;
    if (f < head) fx.spark(line(f, j), 0.156, g, hue, 1.2);
  }
}

function reelThread(reel, age, g, aim) {
  if (reel) {
    const k = ease(age / 0.092) * g;
    curve(
      (f) => {
        const a = f * 14;
        return aim.clone().add(vector(0.47 * Math.sin(a), f * 0.91 - 0.45, 0.47 * Math.cos(a)));
      },
      0,
      1,
      24,
      0.05,
      ink(SILK, k),
      0,
      0.14,
    );
  }
}

function trialCocoon(c, _e, p, age) {
  if (age < 0 || age > 1.96) return;
  const g = 1 - ease((age - 1.5) / 0.21);
  const u = ease(age / 0.27);
  const core = p.clone();
  core.y += 1.03;
  if (g > 0.01)
    for (let j = 0; j < 6; j++) {
      const thread = (f) => {
        const a = f * (j % 2 ? -1 : 1) * Math.PI * 4.5 + j * 1.32;
        const d = 0.29 + 0.35 * Math.sin(Math.PI * f) + 0.037 * Math.cos(a * 1.8 + age * 7);
        return core.clone().add(vector(Math.sin(a) * d, (f - 0.5) * 1.93, d * Math.cos(a)));
      };
      cocoonStrand(thread, u, j, c, age, g);
      if (j === 3) halo(core, 0.81, c.hue, 0.45 * g);
    }
  if (age < 0.5) trialBurst(c, core, age, 1.47, 32, 'blood');
  if (age > 1.6) spray(core, (age - 1.6) / 0.38, c.fw, 1.28, c.hue, 59, 'blood', 17);
}

function cocoonStrand(thread, u, j, c, age, g) {
  curve(
    thread,
    0,
    u,
    26,
    0.053 + j * 0.007,
    ink(j % 2 ? SILK : c.hue, (0.57 + 0.17 * Math.cos(age * 11)) * g),
    0,
    0.15,
  );
  if (j < 3)
    sheets.plume(
      WAVE,
      j + 2,
      0.07,
      ink(j ? SILK : c.hue, 0.47 * g),
      25,
      (f) => thread(u * f),
      (f) => 0.36 * Math.sin(Math.PI * f),
    );
}

function trialBurst(c, p, age, r, seed, kind) {
  if (age < 0 || age > 0.65) return;
  pulseMark(p, c.hue, c.hex, 1.5 * Math.exp(-age * 8), r * 0.82);
  spray(p, age / 0.6, c.fw, r, c.hue, seed, kind, 23);
}

function trialSoul(c, e, p, age) {
  if (age < 0 || age > 1.14) return;
  const centre = p.clone();
  centre.y += 0.98;
  trialBurst(c, centre, age, e.r * 1.32, 28, 'spark');
  for (let j = 0; j < 3; j++) {
    const q = c.anchor(`Maw${j}`);
    const u = sat((age - 0.092 * j) / 0.89);
    if (u <= 0 || u >= 1) continue;
    const path = (f) => {
      const v = mixV(centre, q, f);
      const g = Math.sin(f * Math.PI);
      v.y += g * (1.23 + j * 0.43 + 0.32 * Math.cos(f * 9 + j));
      return v.addScaledVector(c.side, g * (j - 1) * 1.24);
    };
    curve(path, Math.max(0, u - 0.38), u, 14, 0.134, ink(SOUL, 1.37));
    halo(path(u), 0.57, SOUL, 1.38 * Math.sin(u * Math.PI));
  }
}

function trialPoison(c, _e, p, age) {
  if (age < 0 || age > 0.47) return;
  p.y += 0.76;
  halo(p, 0.92, c.hue, Math.exp(-age * 6));
  spray(p, age / 0.45, c.fw, 0.88, c.hue, 21, 'venom', 9);
}

export { trialBreath, trialBurst, trialCocoon, trialPoison, trialSilk, trialSoul };
