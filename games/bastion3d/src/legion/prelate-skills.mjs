// The corrupted prelate's skills: a sun brought down, fire that rolls over the ground, pyres in widening rings.
import { groundY } from '../world/heights.ts';
import { sweep } from './elite-skills.mjs';
import { fault } from './fracture.mjs';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { debris, fx, sheets, spray } from './oak-fx.mjs';
import { BREATH } from './oak-sheet.mjs';
import { tongue } from './plume.mjs';
import { DEEP, FIRE, GOLD, gather, onGround, SMOKE } from './prelate-fire.mjs';
import { firewave } from './prelate-wave.mjs';
import { noise, sat } from './stage.mjs';
import { mark, puff, SCORCH } from './stamps.mjs';

const round = (p, a, r, y = 0) => onGround(p.clone().add(vector(Math.sin(a) * r, 0, Math.cos(a) * r)), y);

/** Flames thrown up at once in a crown, leaning outward, inner ones brighter. */
function crown(p, age, r, tall, solo, seed = 0) {
  const n = solo ? 12 : 6;
  for (let i = 0; i < n; i++) {
    const b = (age - 0.012 * (i % 4)) / (0.42 + 0.24 * noise(i + seed));
    if (b <= 0 || b >= 1) continue;
    const a = i * 2.399 + seed;
    const out = r * (0.15 + 0.62 * noise(i + seed + 5)) * (0.5 + 0.5 * ease(b * 2.2));
    const lean = vector(Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.55);
    const high = tall * (0.6 + 0.65 * noise(i + seed + 11));
    tongue(round(p, a, out), high, high * 0.5, b, i * 1.7 + seed, ink(i % 3 ? FIRE : GOLD, 1.05), lean);
  }
}

function sunstrike(c) {
  const { s, h, blow, tip, atFloor, solo, forward } = c;
  const [{ time }] = c.act.cast.events;
  gather(c, 0.2, time - 0.12);
  sweep(c, 0.4, 0.47, time, 0.5);
  blow('Focus', 0.47, time, h * 0.34, true, 'hot');
  const at = atFloor(tip('Focus', 0.47));
  crown(at.addScaledVector(forward, 0.3), s - time, 1.3, h * 0.42, solo, 3);
}

/** A sun as heavy as a house: a molten clod in rolling fire, its tail torn upward. */
function star(p, r, s, k, way, solo) {
  for (let i = 0; i < (solo ? 9 : 5); i++) {
    const a = i * 2.399;
    const off = vector(Math.sin(a) * 0.45, ((i * 0.618) % 1) - 0.5, Math.cos(a) * 0.45).multiplyScalar(r * (i ? 1 : 0));
    const q = p.clone().add(off);
    const size = r * (i ? 0.75 + 0.35 * noise(i) : 1.35) * k;
    fx.props.basalt.push(q.x, q.y, q.z, size, size * 0.86, size * 0.93, s * 2 + i, s * 1.3 + i * 2, i, 1);
  }
  for (let i = 0; i < (solo ? 11 : 5); i++) {
    const a = i * 2.399 + s * 3;
    const foot = p.clone().add(vector(Math.sin(a) * r * 0.75, -0.35 * r, Math.cos(a) * r * 0.75));
    const long = r * (2.2 + 1.7 * noise(i + 3)) * k;
    const path = (f) => {
      const q = foot.clone().addScaledVector(way, -long * f);
      const w = a + f * 1.6 + s * 4;
      return q.add(vector(Math.sin(w), 0, Math.cos(w)).multiplyScalar(r * 0.34 * f));
    };
    const c = i % 3 ? FIRE : GOLD;
    sheets.plume(
      BREATH,
      i * 1.9,
      0.08 + 0.25 * noise(i),
      ink(c, 0.95 * k),
      solo ? 9 : 5,
      path,
      (f) => r * (1.15 - 0.6 * f),
    );
  }
}

function sunfall(c) {
  const { s, h, act, local, solo, shine, color } = c;
  const [{ time, r }] = act.cast.events;
  gather(c, 0.2, time - 0.24);
  sweep(c, 0.42, 0.475, 1.18, 0.4);
  const at = onGround(local(act.reach, 0, 0));
  const born = ease((s - 0.42) / 0.45);
  const fall = sat((s - 1.16) / (time - 1.16)) ** 2;
  const sky = at
    .clone()
    .add(vector(0, h * 1.75, 0))
    .addScaledVector(c.forward, -h * 0.35);
  if (born > 0 && s < time) {
    const p = mixV(sky, at, fall);
    const way = fall > 0 ? at.clone().sub(sky).normalize() : vector(0, -0.45, 0);
    star(p, h * 0.2, s, born, way, solo);
    shine(p, 7 * born, h * 0.5);
    // the ground under it already smokes
    for (let i = 0; i < 7; i++) {
      const u = (s * 1.3 + i / 7) % 1;
      puff(round(at, i * 2.4, r * 0.7 * noise(i), 0.2 + u), 0.8 + u, i, u, ink(SMOKE, 1.6 * born));
    }
    mark(SCORCH, at, r * 1.5 * born, 1, 0.55, ink(DEEP, 0.9 * born), s * 0.4);
  }
  const age = s - time;
  if (age < 0) return;
  crown(at, age, r, h * 0.95, solo, 7);
  crown(at, age - 0.1, r * 1.1, h * 0.6, solo, 31);
  fault(at, age, r * 1.5, color, 5);
  debris(at, r * 0.9, age, 23, 0, solo);
  for (let i = 0; i < (solo ? 22 : 9); i++)
    fx.toss(at, i, 71, age, r * 1.7, 3.1, 0.52 * (1 - ease((age - 0.75) / 0.35)), 1 - ease(age / 0.9), fx.props.basalt);
  spray(at.clone().add(vector(0, 0.3, 0)), age / 0.55, vector(0, 1, 0), r * 2, GOLD, 13, 'spark', solo ? 70 : 30);
  shine(at, 16 * Math.exp(-age * 5), r);
  mark(SCORCH, at, r * 2.6, 1, 0.1 + 0.85 * sat(age / 1), [2.4, 0.8, 0.2], 1.1);
  pall(at, age, r, 7);
}
/** Black smoke rolling off a burst. */
function pall(p, age, r, n) {
  for (let i = 0; i < n; i++) {
    const u = (age - 0.05 - 0.02 * i) / 1.05;
    const q = round(p, i * 2.399, r * (0.3 + 0.7 * ease(u * 1.6)), 0.5 + 2.1 * sat(u));
    puff(q, r * (0.55 + 0.75 * sat(u)), i * 3 + 1, u, SMOKE);
  }
}

/** Fire out of the ground: torn sheets that climb, lean outward and break up; no two are alike. */
function pillar(p, age, tall, wide, seed, solo, out) {
  const u = age / (0.5 + 0.3 * noise(seed));
  if (u <= 0 || u >= 1) return;
  const up = tall * (1 - (1 - sat(u * 2.6)) ** 2);
  const dim = 1 - ease((u - 0.4) / 0.6);
  for (let k = 0; k < (solo ? 4 : 2); k++) {
    const off = wide * (noise(seed + k * 3) - 0.5) * 1.7;
    const high = up * (0.5 + 0.6 * noise(seed * 1.7 + k));
    const path = (f) => {
      const w = seed + k * 1.9 + f * 4.4 - age * 13;
      return p
        .clone()
        .add(vector(out.z * off, high * f, -out.x * off))
        .addScaledVector(out, wide * (1.1 * f * f + 0.25 * k * f) + Math.sin(w) * wide * 0.3 * f);
    };
    const rgb = ink(k === 1 ? GOLD : k === 2 ? DEEP : FIRE, 0.95 * dim);
    sheets.plume(BREATH, seed + k * 2.3, 0.05 + 0.62 * u, rgb, solo ? 9 : 5, path, (f) => wide * (1.7 - 1.1 * f));
  }
  mark(SCORCH, p, wide * 3.6, 1, 0.1 + 0.85 * u, [1.7, 0.48, 0.12], seed);
  spray(p, u, vector(0, 1, 0), tall * 0.6, GOLD, seed + 3, 'spark', solo ? 9 : 4);
  puff(
    p
      .clone()
      .addScaledVector(out, wide * u)
      .add(vector(0, tall * (0.25 + 0.5 * u), 0)),
    wide * (2 + 1.8 * u),
    seed,
    u,
    SMOKE,
  );
}
function pyre(c) {
  const { s, h, act, local, solo, blow, color, shine } = c;
  const { events } = act.cast;
  gather(c, 0.15, events[0].time - 0.12);
  sweep(c, 0.42, 0.475, events[0].time, 0.4);
  const mid = onGround(local(0, 0, 0));
  blow('Focus', 0.475, events[0].time, h * 0.3, true, 'hot');
  fault(mid, s - events[0].time + 0.12, events[events.length - 1].r * 0.95, color, 2);
  events.forEach((e, j) => {
    const n = j ? 18 : 9;
    const r = ((e.inner ?? 0.9) + e.r) / 2;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.7 * noise(i + j * 5)) / n) * 6.2832 + j * 0.4;
      const at = round(mid, a, r + (noise(i + 9 * j) - 0.5) * (j ? 1.9 : 0.8));
      const tall = h * (0.42 + 0.62 * noise(i * 3 + 2 + j) ** 1.4);
      const out = vector(Math.sin(a), 0, Math.cos(a));
      pillar(
        at,
        s - e.time + 0.05 - 0.08 * noise(i + 4),
        tall,
        h * (0.16 + 0.07 * noise(i)),
        i * 1.9 + j * 7,
        solo,
        out,
      );
    }
    shine(mid, 9 * Math.exp(-Math.max(0, s - e.time) * 5) * (s >= e.time ? 1 : 0), e.r);
  });
}

/** Ground left burning, as long as it still hurts. */
function embers(p, age, fade, solo) {
  const r = p.r * ease(age / 0.3);
  const at = vector(p.x, groundY(p.x, p.z), p.z);
  fx.ground.strike(p.x, p.z, p.r * 0.85, 0.5, fade);
  mark(SCORCH, at, r * 2.5, 1, 0.42 + 0.3 * (1 - fade), ink([1.5, 0.34, 0.07], fade), p.x);
  for (let i = 0; i < (solo ? 12 : 5); i++) {
    const u = (age * (0.95 + 0.5 * noise(i)) + noise(i + 7)) % 1;
    const q = round(at, i * 2.399, r * Math.sqrt(noise(i + 3)) * 0.9);
    tongue(q, (0.8 + 1.1 * noise(i + 5)) * fade, 0.6, u, i * 2.3, ink(i % 3 ? FIRE : GOLD, 0.85 * fade));
    if (i % 3 === 0) puff(q.add(vector(0, 1 + u, 0)), 0.8 + u, i, u, SMOKE);
  }
  fx.light(at.add(vector(0, 0.7, 0)), 0xff7a22, 2.6 * fade, 4.5);
}

/** The seam down his chest breathes, embers rise from the train and the ruby never quite goes out. */
function prelateAura({ P, h, fury, wound, alive, tools, lick, side }) {
  const { flame, rise, flick } = tools;
  for (let i = 0; i < 3; i++) {
    const p = P(`Seam${i}`);
    fx.spark(p, h * 0.045, (0.3 + 0.7 * fury + 0.5 * wound) * alive * flick(i), FIRE, 1.7);
    lick(p, 1, h * 0.05 * (1 + fury), h * 0.03, 0.9, i * 5 + 3, ink(FIRE, 0.4 + 0.6 * fury + 0.5 * wound));
  }
  for (let i = 0; i < 2; i++) {
    flame(P(`Eye${i}`), h * 0.008, 0.9 + fury, FIRE, [1, 0.72, 0.4], i);
    lick(P(`Arm${i}`), 1, h * 0.06 * (0.6 + fury), h * 0.03, 0.8, i * 9 + 11, ink(DEEP, 0.4 + 0.7 * fury));
  }
  lick(P('Gem'), 3, h * 0.12 * (0.8 + fury), h * 0.07, 0.85, 40, ink(FIRE, 0.55 + 0.6 * fury));
  rise(P('Gem'), 3, h * 0.26, h * 0.005, 1.4, 21, (q, u, z) => fx.spark(q, z, 1.8 * alive * (1 - u), GOLD, 1.5));
  for (let i = 0; i < 3; i++) {
    const p = P(`Hem${i}`).addScaledVector(side, 0.02);
    lick(p, 2, h * 0.075 * (1 + 0.6 * fury), h * 0.05, 1, i * 7 + 60, ink(DEEP, 0.55 + 0.5 * fury));
    rise(p, 2, h * 0.2, h * 0.0045, 1.7, i * 13 + 5, (q, u, z) => fx.spark(q, z, 1.6 * alive * (1 - u), FIRE, 1.4));
  }
}

const PRELATE_ACTS = { sunstrike, sunfall, firewave, pyre };

export { embers, PRELATE_ACTS, prelateAura };
