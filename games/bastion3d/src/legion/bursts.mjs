// What the horde's crowd and the fire pots leave where they strike: venom, rubble, splinters, claws, graves, fire.
import { groundY } from '../world/heights.ts';
import { stageRite } from './frame.mjs';
import { ease, ink, vector } from './geometry.mjs';
import { debris, fx, sheets, spray } from './oak-fx.mjs';
import { BREATH, SLASH } from './oak-sheet.mjs';
import { tongue } from './plume.mjs';
import { noise, sat } from './stage.mjs';
import { BILE, FLAME, mark, puff, RING, SCORCH, spill } from './stamps.mjs';

const UP = vector(0, 1, 0);
const FIRE = [1, 0.24, 0.035];
const GOLD = [1, 0.5, 0.12];
const SOUL = [0.2, 1, 0.42];
const CLAW = [0.62, 0.2, 1];
const FOUL = [0.115, 0.135, 0.035];
const SOOT = [0.085, 0.062, 0.052];
const STONE = [0.17, 0.145, 0.118];

const round = (p, a, r, y = 0) => {
  const q = p.clone().add(vector(Math.sin(a) * r, 0, Math.cos(a) * r));
  q.y = groundY(q.x, q.z) + y;
  return q;
};
/** Smoke rolling outward and up from `p`, `n` clouds of it. */
function roll(p, age, r, n, rgb, life = 1) {
  for (let i = 0; i < n; i++) {
    const u = (age - 0.025 * i) / (life * (0.7 + 0.5 * noise(i)));
    const q = round(p, i * 2.399 + p.x, r * (0.2 + 0.8 * noise(i + 3)) * (1 - (1 - sat(u)) ** 3), 0.35 + 1.1 * sat(u));
    puff(q, r * (0.4 + 0.65 * sat(u)), i + p.z, u, rgb);
  }
}
/** Tongues of fire thrown up in a crown. */
function flames(p, age, r, tall, n) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + p.x;
    const b = (age - 0.015 * (i % 4)) / (0.34 + 0.3 * noise(i));
    if (b <= 0 || b >= 1) continue;
    const high = tall * (0.45 + 0.75 * noise(i + 9));
    const lean = vector(Math.sin(a) * 0.6, 0, Math.cos(a) * 0.6);
    const at = round(p, a, r * (0.1 + 0.6 * noise(i + 5)) * (0.5 + 0.5 * ease(b * 2)));
    tongue(at, high, high * 0.55, b, i * 1.7, ink(i % 3 ? FIRE : GOLD, 1.05), lean);
  }
}

/** The boils give: a crown of bile stands up, folds outward and lies there. */
function venom({ p, age, r, solo }) {
  spill(p, r * 0.62, p.x * 3 + p.z, age, 1 - ease((age - 1.5) / 0.6), BILE, 9);
  // skin and clots torn off him, each on its own arc and trailing what it is made of
  const at = p.clone().add(vector(0, 1, 0));
  for (let i = 0; i < (solo ? 26 : 10); i++) {
    const a = i * 2.399 + p.x;
    const t = age / (0.45 + 0.4 * noise(i));
    if (t >= 1) continue;
    const far = r * (0.35 + 0.85 * noise(i + 4));
    const high = r * (0.35 + 0.75 * noise(i + 8));
    const q = at.clone().add(vector(Math.sin(a) * far * t, high * 4 * t * (1 - t) - t, Math.cos(a) * far * t));
    const dir = vector(Math.sin(a) * far, high * 4 * (1 - 2 * t) - 1, Math.cos(a) * far).normalize();
    fx.fling(q, dir, (0.05 + 0.13 * noise(i + 2) ** 2) * (1 - 0.6 * t), 1.6 + 2.2 * noise(i), [0.2, 0.26, 0.025]);
    if (i % 3 === 0) puff(q, 0.35 + 0.5 * t, i, 0.15 + 0.8 * t, FOUL);
  }
  spray(p.clone().add(vector(0, 0.8, 0)), age / 0.6, UP, r * 1.5, FOUL, 5, 'venom', solo ? 44 : 18);
  roll(p, age, r, solo ? 9 : 5, FOUL, 1.7);
}
function fireVenom(c) {
  venom(c);
  fire(c);
}
/** A pot of fire breaks: one bright breath, a low crown of flame, soot. */
function fire({ p, age, r, solo }) {
  if (age < 0.12) mark(FLAME, p.clone().add(vector(0, r * 0.45, 0)), r * 1.5, p.x, age / 0.12, [2.6, 1.05, 0.25]);
  flames(p, age, r, r * 1.05, solo ? 14 : 6);
  mark(SCORCH, p, r * 2.1, 1, 0.1 + 0.85 * sat(age / 1.1), [2.1, 0.6, 0.13], p.x);
  spray(p.clone().add(vector(0, 0.2, 0)), age / 0.5, UP, r * 1.4, GOLD, 3, 'spark', solo ? 26 : 10);
  roll(p, age - 0.06, r * 0.9, solo ? 5 : 3, SOOT);
}
/** The stone he carried goes to pieces: a shock through the ground, blocks tossed high, grit over all. */
function rubble({ p, age, r, solo }) {
  mark(RING, p, r * (0.8 + 1.9 * (1 - (1 - sat(age / 0.5)) ** 3)), 1, 0.15 + age / 0.6, STONE, p.x);
  debris(p, r * 0.8, age, 17, 0, true);
  const gone = 1 - ease((age - 1) / 0.5);
  for (let i = 0; i < (solo ? 20 : 8); i++) fx.toss(p, i, 91, age, r * 1.15, 2.1, 0.4 * gone, 0);
  roll(p, age, r * 1.15, solo ? 10 : 5, STONE, 1.5);
}
/** The log goes in: chips fly off its end the way it was driven, dust comes back along it. */
function splinters({ p, age, yaw, r, solo }) {
  const way = vector(Math.sin(yaw), 0, Math.cos(yaw));
  const hit = p.clone().add(vector(0, 0.75, 0));
  const left = 1 - ease((age - 0.75) / 0.45);
  const back = p
    .clone()
    .addScaledVector(way, -0.3)
    .add(vector(0, 0.55, 0));
  for (let i = 0; i < (solo ? 16 : 6); i++) {
    const long = (0.28 + 0.4 * noise(i + 6)) * left;
    fx.toss(back, i, 61, age, r * (0.7 + 0.5 * noise(i)), 1.5, long, 0, fx.props.bark);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.42;
    const dir = vector(Math.sin(yaw + a), 0.25 + 0.3 * noise(i), Math.cos(yaw + a)).normalize();
    fx.streak(hit, dir, r * (0.8 + 0.6 * noise(i)) * ease(age / 0.08), 0.09, age / 0.17, [1.5, 1.15, 0.75], i);
  }
  roll(p, age, r * 0.6, solo ? 5 : 3, STONE, 0.8);
  debris(p, r * 0.55, age, 23, 0, true);
}
/** Four nails of one hand down across him, then the other hand's back over them. */
function rake({ p, age, yaw, r, solo }) {
  const side = vector(Math.cos(yaw), 0, -Math.sin(yaw));
  const way = vector(Math.sin(yaw), 0, Math.cos(yaw));
  for (const [hand, late] of [
    [1, 0],
    [-1, 0.09],
  ]) {
    const u = (age - late) / 0.3;
    if (u < 0 || u >= 1) continue;
    const open = ease(u * 4);
    for (let j = 0; j < 4; j++) {
      const at = (f, w) => {
        const k = (f - 0.5) * 2 * open;
        const lift = 1.3 + 0.13 * (j - 1.5) - 0.62 * k + w * 0.13 * (1 - 0.8 * k * k);
        return p
          .clone()
          .addScaledVector(side, hand * k * r * (0.62 + 0.06 * j))
          .addScaledVector(way, 0.3 * r * (k * k - 1) - 0.4)
          .add(vector(0, lift, 0));
      };
      sheets.strip(SLASH, j * 3 + hand, u, ink(CLAW, 2.1), solo ? 12 : 6, (f) => [at(1 - f, -1), at(1 - f, 1)]);
    }
  }
  spray(p.clone().add(vector(0, 1.1, 0)), age / 0.35, way, r * 0.9, CLAW, 7, 'blood', solo ? 14 : 6);
}
/** A mouthful of acid lands: a low splash, a slick that eats and smokes. */
function acid({ p, age, r, solo }) {
  spill(p, r * 0.75, p.x + p.z * 5, age, 1 - ease((age - 1.4) / 0.6), BILE, 6);
  spray(p.clone().add(vector(0, 0.25, 0)), age / 0.42, UP, r * 1.6, FOUL, 9, 'venom', solo ? 26 : 10);
  for (let i = 0; i < 5; i++) {
    const u = (age - 0.1 - 0.2 * i) / 0.9;
    puff(round(p, i * 2.4, r * 0.5, 0.25 + 0.9 * sat(u)), 0.55 + 0.7 * sat(u), i, u, FOUL);
  }
}
/** The witch calls: the earth splits, pale fire pulls the dead man up and lets go of him. */
function grave({ p, age, r, solo }) {
  mark(SCORCH, p, r * 1.7, 1, 0.1 + 0.85 * sat(age / 1.25), ink(SOUL, 0.55), p.x);
  debris(p, r * 0.7, age, 31, 0, true);
  const u = age / 1.25;
  const dim = 1 - ease((u - 0.55) / 0.45);
  for (let i = 0; i < (solo ? 9 : 4); i++) {
    // wisps drawn in from the ground round him, no two the same height, gone into him as he stands up
    const tall = 0.7 + 1.5 * noise(i + p.x);
    const path = (f) => {
      const w = i * 2.399 + f * (1.4 + 1.6 * noise(i)) - age * (2.5 + 2 * noise(i + 5));
      const wide = r * (0.85 - 0.65 * f ** 0.7) * (0.7 + 0.5 * noise(i + 2));
      return p.clone().add(vector(Math.sin(w) * wide, 0.05 + tall * f * ease(u * 3), Math.cos(w) * wide));
    };
    const thin = 0.07 + 0.1 * noise(i + 7);
    sheets.plume(
      BREATH,
      i * 2.1,
      0.15 + 0.7 * sat(u),
      ink(SOUL, 0.36 * dim),
      solo ? 10 : 5,
      path,
      (f) => thin * Math.sin(Math.PI * (0.08 + 0.92 * f)) * 1.3,
    );
    const b = (age * 1.6 + noise(i)) % 1;
    const lick = 0.5 + 0.5 * noise(i + 3);
    tongue(round(p, i * 2.399, r * 0.6 * noise(i + 1)), lick * dim, 0.34, b, i, ink(SOUL, 0.5 * dim));
  }
  fx.light(p.clone().add(vector(0, 0.8, 0)), 0x54f59a, 3.2 * dim, 4);
}

/** Seconds each lasts, and what draws it. */
const SHOWS = {
  venom: [2.1, venom],
  fireVenom: [2.1, fireVenom],
  fire: [1.3, fire],
  rubble: [1.7, rubble],
  splinters: [1.3, splinters],
  rake: [0.45, rake],
  acid: [2, acid],
  grave: [1.3, grave],
};
/** Beyond this many at once the oldest gives way. */
const MOST = 24;
const live = [];

function addBurst(kind, x, z, r, yaw = 0) {
  if (live.length >= MOST) live.shift();
  live.push({ kind, r, yaw, age: 0, p: vector(x, groundY(x, z), z) });
}
const clearBursts = () => {
  live.length = 0;
};
/** Ages them all and has them drawn with the horde's next frame. */
function stepBursts(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    live[i].age += dt;
    if (live[i].age >= SHOWS[live[i].kind][0]) live.splice(i, 1);
  }
  if (!live.length) return;
  const solo = live.length < 5;
  const { x, z } = live[0].p;
  stageRite(
    () => {
      for (const b of live) SHOWS[b.kind][1]({ ...b, solo });
    },
    x,
    z,
  );
}

export default { add: addBurst, clear: clearBursts, step: stepBursts };
