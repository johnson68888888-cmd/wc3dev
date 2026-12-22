// Horde combat • boss-ultimates
import * as T from 'three/webgpu';
import { groundY } from '../world/heights.ts';
import { pulseMark } from './boss-effects.mjs';
import { bell, ease, ink, localSample, mixV, vector } from './geometry.mjs';
import { auraPoints } from './oak-aura.mjs';
import { debris, fx, halo, ribbon, sheets, spray } from './oak-fx.mjs';
import { BREATH, TONGUE } from './oak-sheet.mjs';
import { sideOf } from './plume.mjs';
import { active, bossBook, noise } from './stage.mjs';
import { breathChannel } from './timing.mjs';
import { feedCore } from './wyrm-core.mjs';
import { fissure } from './wyrm-rift.mjs';
import { drawLost, phantomWings } from './wyrm-souls.mjs';

const wyrmFire = [
  [1.22, 0.025, 0.064],
  [0.055, 0.58, 1.36],
  [0.58, 0.058, 1.19],
];

// Apply short local rotations after sampling the base take, restore before the next mixer evaluation.
function wyrmPosture(actor, t) {
  actor.postured = true;
  actor.neckPose ??= ['Neck0', 'Neck1', 'Neck-1', 'Skull0', 'Skull1', 'Skull-1'].map((name) => [
    actor.root.getObjectByName(name),
    new T.Quaternion(),
  ]);
  const bones = actor.neckPose;
  for (const [bone, base] of bones) base.copy(bone.quaternion);
  const s = bossBook.F06.R;
  for (let j = 0; j < 3; j++) {
    const neck = bones[j][0];
    const head = bones[j + 3][0];
    const sign = [0, 1, -1][j];
    const at = s.emit + j * s.gap;
    const k = bell(t, 0.12 + j * 0.22, 1.32 + 0.24 * j, at - 0.19, at + 0.14);
    const thrust = bell(t, at - 0.27, at + 0.19, 3.63, 4.65) + bell(t, 4.75, 5.02, 5.54, 6.46);
    const recoil = 0.115 * bell(t, at, at + 0.085, at + 0.124, at + 0.31) + 0.107 * bell(t, 5.1, 5.17, 5.23, 5.48);
    const fan = bell(t, 0.21, 1.11, 5.43, 6.72);
    const pitch = k * (j ? 0.136 : 0.075) + thrust * [0.284, -0.03, 0.093][j] + recoil;
    neck.rotateX(sign * 0.21 * fan);
    neck.rotateZ(pitch);
    head.rotateZ(-pitch * 0.45 + 0.21 * k);
    head.rotateY(sign * 0.09 * fan);
  }
}

function drawAbyss(a, root, t, drill) {
  const s = bossBook.F06.R;
  if (t > s.seconds) return;
  const local = localSample(a, root);
  const fw = vector(Math.sin(a.turn), 0, Math.cos(a.turn));
  const floor = (x, z) => {
    const p = local(x, 0, z);
    p.y = groundY(p.x, p.z) + 0.062;
    return p;
  };
  const land = floor(...s.spots[0]);
  const age = t - s.burstAt;
  const solo = active.length === 1;
  const c = { a, s, fw, side: sideOf(fw), floor, land, P: auraPoints(a, root), solo };
  const rise = ease((t - 2.42) / 1.51);
  const open = bell(t, 2.28, 3.09, 3.24, 4.21);
  const heart = land.clone();
  heart.y += 1.12 + 2.76 * rise - 0.59 * ease((age + 0.2) / 0.2);
  fissure(c, heart, t, age, open);
  phantomWings(c, t);
  if (solo) {
    const light = bell(t, 0.18, 0.99, 5.68, 6.67);
    const chest = c.P('Core').addScaledVector(c.fw, 1.32).addScaledVector(c.side, 1.57);
    chest.y += 1.78;
    fx.light(chest, 0x8671ff, light * (23 + 8 * Math.sin(7 * t)), 7.13);
  }
  for (let i = 0; i < 3; i++) wyrmJet(c, heart, i, t);
  drawLost(c, drill, t, heart);
  const pull = bell(t, 2.33, 3.06, 4.67, 4.97);
  if (pull > 0.001) abyssIntake(c, heart, t, pull);
  feedCore(c, t, heart, age);
  if (age >= 0) wyrmBlast(c, heart, age);
}

function wyrmJet(c, heart, i, t) {
  const s = c.s;
  const from = s.emit + i * s.gap;
  const hit = from + s.travel;
  const u = t - hit;
  const color = wyrmFire[i];
  const mouth = c.P(`Maw${i}`);
  const impact = c.floor(...s.spots[i]);
  const { front: f, gain: g, mouth: power, width } = breathChannel(s, i, t);
  gatherMotes(power, mouth, i, color, c, t);
  const end = mixV(impact, heart, ease((t - hit) / 0.66));
  if (u >= 0 && u < 0.64) {
    spray(impact, u / 0.52, c.fw, 2.36, color, 21 + i, 'spark', 17);
    fx.ground.strike(impact.x, impact.z, s.r, 0.67, 1 - u / 0.64);
  }
  if (g < 0.003) return;
  const path = (w) => {
    const p = mixV(mouth, end, w);
    const h = Math.sin(w * Math.PI);
    p.y += h * ([0.9, -0.14, 0.35][i] + 0.08 * Math.sin(t * 14 - w * 11 + i));
    return p.addScaledVector(c.side, h * (0.115 * Math.sin(10 * w - 13 * t + i) + [0, 0.42, -0.42][i]));
  };
  sheets.plume(
    BREATH,
    4 + i,
    0.19,
    ink(color, 1.21 * g),
    24,
    (v) => path(v * f),
    (v) => width * (0.55 + 0.76 * v),
  );
  jetStrands(f, path, t, i, width, c, color, g, end, mouth);
  jetWake(g, mouth, path, f, t, width, c);
  halo(path(f), 0.79, color, g);
}

function gatherMotes(power, mouth, i, color, c, t) {
  if (power > 0.001) {
    halo(mouth, 0.99 + i * 0.056, color, 2.41 * power);
    for (let j = 0; j < 2; j++) fx.spark(c.P(`Eye${i * 2 + j}`), 0.177, 1.65 * power, color);
    for (let j = 0; j < (c.solo ? 12 : 5); j++) {
      const f = (noise(j + 21) + t * 1.37) % 1;
      const r = (1 - f) * (1.16 + 0.42 * noise(j + 13));
      const a = j * 2.399 + 3 * f;
      const q = mouth
        .clone()
        .addScaledVector(c.side, r * Math.cos(a))
        .addScaledVector(c.fw, r * 0.61);
      q.y += r * Math.sin(a);
      fx.spark(q, 0.047 + 0.108 * f, power * Math.sin(Math.PI * f), color);
    }
  }
}

function jetStrands(f, path, t, i, width, c, color, g, end, mouth) {
  for (let j = 0; j < 3; j++) {
    const strand = (v) => {
      const d = f * v;
      const p = path(d);
      const a = 13 * d + 2.094 * j - 10 * t + i;
      const b = width * (0.15 + 0.28 * v) * Math.sin(v * 2.92);
      p.y += b * Math.sin(a);
      return p.addScaledVector(c.side, b * Math.cos(a));
    };
    sheets.plume(
      TONGUE,
      2 + j + i,
      0.32 + 0.11 * Math.sin(j + t * 19),
      ink(color, g * 1.23),
      15,
      strand,
      (v) => width * (0.33 + 0.41 * v),
    );
  }
  for (let j = 0; j < (c.solo ? 17 : 8); j++) {
    const v = (t * 1.93 + noise(i * 33 + j)) % 1;
    const q = path(f * v);
    q.y += width * (noise(j + 26) - 0.5) * 0.83;
    const dir = end.clone().sub(mouth).normalize();
    fx.streak(q, dir, 0.25 + noise(j + 38) * 0.51, 0.044, v, color, i * 17 + j);
  }
}

function jetWake(g, mouth, path, f, t, width, c) {
  if (g > 0.04) {
    for (let n = 0; n < 2; n++) {
      let prev = mouth;
      for (let v = 1; v <= 11; v++) {
        const p = path((v * f) / 11);
        const a = 6 * n + 4.1 * v + t * 23;
        const side = Math.sin((v / 11) * Math.PI) * width;
        p.y += Math.cos(n * Math.PI + v * 0.4 + t * 15) * 0.32 * side;
        p.addScaledVector(c.side, side * (noise(Math.floor(t * 24) + v * 17 + n) - 0.5) * 1.1);
        p.y += side * 0.136 * Math.sin(a);
        ribbon(prev, p, 0.028 * g, [0.92, 0.82, 1.16], 0.13, 0.13);
        prev = p;
      }
    }
  }
}

function abyssIntake(c, heart, t, open) {
  const { land: p, s, solo } = c;
  fx.light(heart, 0x6021ff, 67 * open, 8.3);
  for (let j = 0; j < (solo ? 26 : 10); j++) {
    const u = (noise(j + 61) + t * (0.47 + 0.23 * noise(j))) % 1;
    const spiral = (f) => {
      const a = j * 2.399 + f * 2.22 + t * 0.51;
      const r = (1 - f * f) * s.reach * (0.61 + 0.37 * noise(j + 71));
      const q = p.clone().add(vector(Math.cos(a) * r, 0, Math.sin(a) * r));
      q.y = groundY(q.x, q.z) + 0.11 + (heart.y - p.y) * f * f + 0.35 * Math.sin(f * Math.PI);
      return q;
    };
    const q = spiral(u);
    const scale = (0.08 + 0.31 * noise(j + 72) ** 3) * open * Math.sin(u * Math.PI);
    fx.props.basalt.push(q.x, q.y, q.z, scale, scale * 1.69, scale, j + u * 5.6, u * 4, j, 0.0);
    if (j % 2 === 0) {
      const v = (f) => spiral(Math.max(0, u - f * 0.36));
      sheets.plume(BREATH, 2 + j, 0.31, ink([0.18, 0.12, 0.65], open * 0.64), 12, v, (f) => open * (0.23 + 0.29 * f));
    }
    fx.vapour(q, (0.57 + u * 0.53) * open, j + 4, u, [0.14, 0.07, 0.24]);
    fx.spark(q, 0.092, open * 1.2, [0.22, 0.7, 1]);
  }
}

function wyrmBlast(c, heart, age) {
  const { land: p, s, solo, fw } = c;
  const power = Math.exp(-age * 9);
  pulseMark(heart, [0.53, 0.33, 1], 0x9564ff, 5.4 * power, 4.91);
  if (age < 0.41) {
    const arc = (f) => mixV(heart, p, f);
    sheets.plume(BREATH, 4, age / 0.41, [1.38, 0.93, 2.25], 11, arc, (f) => 1.23 + 1.25 * f);
  }
  spray(heart, age / 0.54, fw, 8.31, [0.45, 0.3, 1], 71, 'spark', 75);
  debris(p, s.burstR, age, 93, 0.03, true);
  fx.ground.strike(p.x, p.z, s.burstR, 0.86, 1 - ease((age - 0.52) / 1.23));
  if (age < 0.52) {
    for (let j = 0; j < (solo ? 49 : 17); j++) {
      const a = j * 2.399 + noise(j) * 0.28;
      const u = age / (0.24 + 0.28 * noise(j + 85));
      if (u >= 1) continue;
      const dir = vector(Math.sin(a), noise(3 * j + 23) * 1.56 - 0.69, Math.cos(a)).normalize();
      const q = heart.clone().addScaledVector(dir, (1 - (1 - u) ** 3) * (3.75 + 4.9 * noise(j + 66)));
      if (q.y <= groundY(q.x, q.z)) continue;
      const k = (1 - u) ** 2;
      fx.streak(q, dir, (1.19 + 1.93 * noise(j)) * k, 0.037 + 0.112 * k, u, ink([0.44, 0.67, 1.28], 2.1 * k), j + 15);
    }
  }
  if (age > 1.56) return;
  abyssDebris(solo, age, heart, p);
}

export { drawAbyss, wyrmPosture };

function abyssDebris(solo, age, heart, p) {
  for (let j = 0; j < (solo ? 21 : 9); j++) {
    const u = age / (0.52 + noise(j + 69) * 0.89);
    const a = 2.399 * j;
    if (u >= 1) continue;
    const dir = vector(Math.sin(a), 0, Math.cos(a));
    const r = 3.14 + 3.96 * noise(j + 88);
    const arc = (f) => {
      const k = Math.max(0, u - f * 0.37);
      const q = mixV(heart, p, k);
      q.y += Math.sin(k * Math.PI) * (1.48 + 2.21 * noise(j + 18));
      return q.addScaledVector(dir, r * (1 - (1 - k) ** 3));
    };
    const color = j % 3 ? [0.26, 0.53, 1.12] : [0.63, 0.083, 1.31];
    const q = arc(0);
    const g = 1 - ease((u - 0.42) / 0.58);
    sheets.plume(TONGUE, j, 0.24 + u * 0.51, ink(color, 1.36 * g), 13, arc, (f) => 0.52 * (1 - f) * g + 0.039);
    fx.spark(q, 0.27, 1.47 * g, color);
    fx.vapour(q, 0.91 + u, j + 12, u, [0.127, 0.057, 0.23]);
  }
}
