// Horde combat • eclipse

import { solarShake, sunAxis, sunVeil } from '../render/time-grade.ts';
import { groundY } from '../world/heights.ts';
import { pulseMark, seethe } from './boss-effects.mjs';
import { drawSolarFloor } from './eclipse-floor.mjs';
import { crownSky, sunHammer } from './eclipse-sky.mjs';
import { fault } from './fracture.mjs';
import { bell, ease, ink, localSample, mixV, vector } from './geometry.mjs';
import { GOLD } from './oak-aura.mjs';
import { curve, debris, fx, halo, sheets, spray } from './oak-fx.mjs';
import { BREATH, SLASH, TONGUE } from './oak-sheet.mjs';
import { tongue } from './plume.mjs';
import paths from './sockets.json';
import { active, bossBook, noise, sat } from './stage.mjs';
import { eclipsePhase, trialSocket } from './timing.mjs';

const melt = [1, 0.145, 0.009];
const sunGold = [1, 0.53, 0.074];

function drawEclipse(a, actor, t) {
  const skill = bossBook.F02.R;
  const age = t - skill.impact;
  const solo = active.length === 1;
  if (t > skill.seconds) return;
  const { root } = actor;
  const local = localSample(a, root);
  const fw = vector(Math.sin(a.turn), 0, Math.cos(a.turn));
  const socket = (u, name = 'Edge') => local(...trialSocket(paths.F02, 3, name, eclipsePhase(u)));
  const pit = socket(skill.impact);
  pit.y = groundY(pit.x, pit.z) + 0.062;
  const edge = socket(t);
  const sun = local(-2.54, 6.51, -2.55);
  const rise = ease((t - 0.42) / 1.17);
  const split = ease((age - 0.15) / 0.91);
  const gain = rise * (1 - split);
  const pull = bell(t, 1.33, 2.46, 2.68, 2.94);
  const radius = (solo ? 3.31 : 2.38) * (0.37 + 0.63 * rise) * (1 - 0.13 * ease((t - 2.47) / 0.284) + 0.26 * split);
  sun.y -= 2.91 * (1 - rise);
  if (solo) {
    const power = 0.034 * bell(t, 1.42, 2.41, 2.47, 2.65) + (age >= 0 ? 0.32 * Math.exp(-age * 5.55) : 0);
    solarShake.set(0.61 * Math.sin(47 * age), Math.cos(62 * age), Math.sin(78 * age)).multiplyScalar(power);
  }
  const dim = 0.93 * bell(t, 0.42, 1.89, 3.12, 5.42) * (1 - 0.67 * bell(age, -0.029, 0.006, 0.027, 0.204));
  sunAxis.value.set(a.x, a.z, pit.x, pit.z);
  sunVeil.value.set(dim, skill.outer * (0.84 + 0.52 * rise), t * 0.49, 0);
  if (gain > 0.002) crownSky(sun, radius, t, age, gain, solo);
  solarStep(t, local);
  hammerHeat(t, edge, pull, pit, skill, solo, sun, radius, fw, actor, age, socket);
  eclipseFloor(pit, skill, t, age, solo);
  if (age < 0) return;
  sunEjecta(age, pit, fw, solo);
  // Cooled fragments of the broken star fall behind the king, outside the damaging wave.
  sunAsh(age, solo, sun, radius);
}

function solarStep(t, local) {
  if (t > 0.49 && t < 1.23) {
    const boot = local(0.58, 0, 1.01);
    const u = (t - 0.49) / 0.74;
    boot.y = groundY(boot.x, boot.z);
    for (let i = 0; i < 11; i++) {
      const v = vector(Math.sin(i * 2.4), 0, Math.cos(i * 2.4));
      fx.dust(boot.clone().addScaledVector(v, 1.93 * u), 0.68 + u, i, u, [0.191, 0.13, 0.093]);
      fx.toss(boot, i, 11, t - 0.49, 1.61, 0.68, 0.15 * (1 - u), 0.13);
    }
  }
}

function hammerHeat(t, edge, pull, pit, skill, solo, sun, radius, fw, actor, age, socket) {
  const heat = bell(t, 0.78, 2.51, 3.12, 3.57);
  if (heat > 0) {
    pulseMark(edge, sunGold, 0xff8518, heat * (0.69 + pull * 0.6), 1.44);
    if (heat > 0.14) seethe(pit, heat, skill.r, 87, melt);
    solarArc(pull, solo, t, sun, edge, radius, fw);
    const swell = bell(t, 2.33, 2.843, 3.113, 3.349);
    if (swell > 0.001) sunHammer(actor, edge, swell);
    if (t > 2.905 && age < 0.21) {
      const head = Math.min(t, skill.impact);
      const lo = Math.max(2.91, t - 0.244);
      const decay = ease(age / 0.21);
      const line = (f) => socket(head - (head - lo) * f);
      sheets.strip(SLASH, 7, decay, ink(sunGold, 1.78), 32, (f) => {
        const u = head - (head - lo) * f;
        const p = socket(u);
        const base = socket(u, 'MaceGrip');
        return [mixV(base, p, 0.19), mixV(base, p, 1.35)];
      });
      sheets.plume(TONGUE, 15, 0.36, ink(melt, 1.33 * (1 - decay)), 26, line, (f) => 3.3 * (1 - f));
    }
  }
}

function solarArc(pull, solo, t, sun, edge, radius, fw) {
  if (pull > 0)
    for (let j = 0; j < (solo ? 5 : 2); j++) {
      const angle = t * 1.1 + j * 2.399;
      const arc = (f) => {
        const q = mixV(sun, edge, f);
        const theta =
          angle +
          f * (0.76 + 0.28 * noise(j * 15)) +
          0.12 * Math.sin(f * 7 + t * 3 + j * 12) +
          0.047 * Math.sin(f * 23 + t * 9 + j);
        const r = radius * (1 - f) * (1 + 0.36 * Math.sin(f * Math.PI));
        q.y += Math.sin(theta) * r + Math.sin(f * Math.PI) * 1.04;
        q.addScaledVector(fw, r * Math.cos(theta));
        return q;
      };
      const u = (t * 1.56 + noise(j)) % 1;
      sheets.plume(BREATH, 6 + j, 0.24, ink(melt, pull * 0.36), 17, arc, (f) => 0.56 - 0.364 * f);
      curve(arc, Math.max(0, u - 0.31), u, 12, 0.032, ink(sunGold, pull * 0.92));
      fx.spark(arc(u), 0.24, pull * 2, sunGold);
    }
}

function sunEjecta(age, pit, fw, solo) {
  if (age < 1.29) {
    pulseMark(pit, GOLD, 0xff510c, 4.1 * Math.exp(-age * 7), 3.45);
    if (age < 0.16) halo(pit.clone().add(vector(0, 1.12, 0)), 3.15, [1, 0.91, 0.64], 3 * (1 - age / 0.16) ** 3);
    spray(pit, age / 0.76, fw, 6.4, sunGold, 43, 'hot', 68);
    debris(pit, 4.71, age, 66);
    for (let j = 0; j < (solo ? 12 : 5); j++) {
      const u = age / (0.46 + 0.43 * noise(j + 92));
      const v = vector(Math.sin(j * 2.4), 0, Math.cos(j * 2.4));
      if (u < 1)
        tongue(
          pit.clone().addScaledVector(v, 0.73),
          6.38 - 0.33 * j,
          2.02,
          u,
          j + 24,
          ink(melt, 1.53),
          v.multiplyScalar(0.37),
        );
    }
  }
}

function sunAsh(age, solo, sun, radius) {
  if (age > 0.14 && age < 2.48)
    for (let i = 0; i < (solo ? 28 : 8); i++) {
      const a = i * 2.399;
      const k = noise(32 + i);
      const u = (age - 0.14 - k * 0.55) / (0.96 + 0.61 * noise(i + 16));
      if (u < 0 || u >= 1) continue;
      const q = sun
        .clone()
        .add(vector(Math.sin(a) * radius * (0.67 + u), Math.cos(a) * radius * 0.69, Math.cos(a) * 2.11 * u));
      const ground = groundY(q.x, q.z);
      q.y = q.y * (1 - u * u) + ground * u * u + 2.17 * u * (1 - u);
      fx.streak(q, vector(-Math.sin(a) * 0.26, 1, 0).normalize(), 0.65 + 1.36 * k, 0.053 + 0.05 * k, u, melt, i + 41);
      fx.spark(q, 0.13 + 0.15 * k, 1 - u, sunGold);
    }
}

function eclipseFloor(p, s, t, age, solo) {
  if (t < 1.13) return;
  const pre = bell(t, 1.13, 2.55, 2.87, 3.13);
  const cool = 1 - ease((age - 1.16) / 1.65);
  const pos = (a, d) => {
    const b = p.clone().add(vector(Math.sin(a) * d, 0, Math.cos(a) * d));
    b.y = groundY(b.x, b.z) + 0.064;
    return b;
  };
  const arrival = (d) => s.travel * Math.max(0, (d - s.r) / (s.outer - s.r));
  drawSolarFloor(p, s, t, age);
  const count = solo ? 44 : 17;
  // Each plate has a buried pivot. A pressure front levers the far end out before the crust settles.
  risingBasalt(count, s, pos, age, arrival, pre, t, cool);
  if (age >= 0) {
    fx.ground.strike(p.x, p.z, s.r + 0.82, 0.93, cool);
    if (age < 1.17) fault(p, age, s.r, melt, 49);
  }
  if (age >= 0 && age < 1.35)
    fx.light(p.clone().add(vector(0, 1.49, 0)), 0xff5310, 69 * (1 - ease((age - 0.27) / 1.08)), 8.4);
  if (age < 0 || age > s.travel + 0.34) return;
  const rho = age < 0.09 ? s.r * ease(age / 0.09) : s.r + (s.outer - s.r) * sat(age / s.travel);
  solarStreaks(solo, pos, rho, age, s);
}

export { drawEclipse };

function risingBasalt(count, s, pos, age, arrival, pre, t, cool) {
  for (let i = 0; i < count; i++) {
    const a = i * 2.399 + 0.34 * noise(i);
    const h = noise(i + 97);
    const d = 1.38 + (s.outer - 1.47) * noise(i + 37);
    const b = pos(a, d);
    const u = age - arrival(d);
    if (u < 0) {
      const g = pre * (0.31 + 1.08 * h);
      const v = 0.137 + 0.48 * noise(i + 23) ** 3;
      basaltLift(g, b, i, v, a, t);
      continue;
    }
    const up = ease((u + 0.023) / 0.143);
    const fall = ease((u - 0.15) / (0.34 + 0.27 * h));
    const sink = ease((u - 0.94) / 1.03);
    const lift = up * (1 - 0.73 * fall) * (1 - sink);
    const w = 0.86 + 1.26 * h * h;
    const size = (1 - sink) * w;
    const high = (1.32 + 3.63 * h * h) * lift;
    fx.props.basalt.push(
      b.x,
      b.y - 0.14 + 0.32 * lift - 0.4 * sink,
      b.z,
      size,
      high + 0.72,
      size * 0.84,
      a,
      0.57 + lift * 0.59,
      0.31 * Math.sin(i),
      1.48 * (1 - fall) + 0.32 * cool,
    );
    if (u < 0.6) {
      const v = pos(a, d + u * 2.17);
      v.y += 0.13 + 0.98 * u;
      fx.dust(v, (1.34 + u * 2) * w, i + 21, u / 0.6, [0.23, 0.128, 0.079]);
      if (i % 3 === 1)
        tongue(b, 1.83 * h + 1.09, 1.19, u / 0.6, i + 16, melt, vector(0.33 * Math.sin(a), 0, 0.33 * Math.cos(a)));
    }
    if (u > 0.36 && u < 1.66 && i % 3 === 0) {
      const f = (u - 0.36) / 1.3;
      b.y += 0.37 + 1.77 * f;
      b.x += f * 0.86;
      fx.vapour(b, (1.18 + 1.09 * f) * w, i + 32, f, [0.137, 0.082, 0.061]);
    }
  }
}

function basaltLift(g, b, i, v, a, t) {
  if (g > 0.004) {
    fx.props.basalt.push(
      b.x,
      b.y + g * (0.91 + 1.43 * noise(34 + i)),
      b.z,
      v * g,
      1.64 * v * g,
      v * g,
      a,
      t + i,
      t * 1.6,
      1.26 * g,
    );
    fx.spark(b, 0.12 + v, g * 0.8, melt);
  }
}

function solarStreaks(solo, pos, rho, age, s) {
  for (let i = 0; i < (solo ? 49 : 23); i++) {
    const a = i * 2.399;
    const b = pos(a, rho - 0.3 * noise(i));
    const g = 1 - ease((age - s.travel) / 0.33);
    b.y += 0.29 * noise(27 + i);
    if (i % 3 === 0)
      fx.streak(
        b,
        vector(Math.sin(a), 0.44, Math.cos(a)).normalize(),
        0.32 + 0.85 * noise(i),
        0.035,
        g * 0.42,
        [1, 0.26, 0.047],
        i,
      );
    if (i % 2 === 0) fx.dust(b, 1.83 * g, i + 39, 0.22 + 0.4 * noise(i), [0.33, 0.16, 0.079]);
  }
}
