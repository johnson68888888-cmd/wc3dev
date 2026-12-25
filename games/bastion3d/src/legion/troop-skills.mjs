// The skills of the horde's rank and file, drawn from the seconds of the cast: fists, bile, wings, thread, claws.
import { groundY } from '../world/heights.ts';
import { fault } from './fracture.mjs';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { curve, debris, fx, sheets, spray } from './oak-fx.mjs';
import { BREATH, SLASH } from './oak-sheet.mjs';
import { rangedCast } from './ranged.mjs';
import { noise, sat } from './stage.mjs';
import { DIRT, FLAME, GORE, mark, puff, RING, SCORCH, spill, TWIRL } from './stamps.mjs';

const BLOOD = [1, 0.06, 0.05];
const EMBER = [1, 0.24, 0.05];
const EARTH = [0.2, 0.155, 0.12];

const around = (p, a, r, y = 0) => {
  const q = p.clone().add(vector(Math.sin(a) * r, 0, Math.cos(a) * r));
  q.y = groundY(q.x, q.z) + y;
  return q;
};

/** Dust driven out along the ground as far as the blow reaches. */
function billow(p, age, reach, solo, rgb = EARTH) {
  const u = age / 0.95;
  if (u <= 0 || u >= 1) return;
  const r = reach * (1 - (1 - u) ** 3);
  for (let i = 0; i < 7; i++) {
    const q = around(p, i * 0.9 + p.x, r * 0.85, 0.3 + 0.5 * u);
    puff(q, reach * (0.38 + 0.5 * u), i + p.z, 0.05 + 0.95 * u, rgb);
  }
  mark(RING, p, r * 2.5, 1, 0.1 + 0.9 * u, rgb, p.x);
  for (let i = 0; i < (solo ? 26 : 9); i++) {
    const q = around(p, i * 2.399, r * (0.72 + 0.34 * noise(i)), 0.12 + 0.35 * u);
    fx.dust(q, reach * (0.16 + 0.24 * u), i, 0.08 + 0.9 * u, rgb);
  }
}

/** Parallel rents torn through the air across the blow, `tilt` radians off level; they open from one end. */
function rents({ side, forward, solo }, mid, age, { tilt, size, count, rgb, last = 0.34 }) {
  const u = age / last;
  if (u <= 0 || u >= 1) return;
  const along = side
    .clone()
    .multiplyScalar(Math.cos(tilt))
    .add(vector(0, Math.sin(tilt), 0));
  const over = side
    .clone()
    .multiplyScalar(-Math.sin(tilt))
    .add(vector(0, Math.cos(tilt), 0));
  const open = 1 - (1 - sat(age / 0.075)) ** 2;
  for (let j = 0; j < count; j++) {
    const off = (j - (count - 1) / 2) * size * 0.25;
    const long = size * (1 - 0.13 * Math.abs(j - (count - 1) / 2));
    sheets.strip(SLASH, j * 3.7 + tilt, ease((u - 0.2) / 0.8) * 0.96, ink(rgb, 1.5), solo ? 18 : 8, (f) => {
      const k = 1 - 2 * f * open;
      const bow = 0.34 * size * (1 - k * k);
      const p = mid
        .clone()
        .addScaledVector(along, k * long)
        .addScaledVector(over, off)
        .addScaledVector(forward, bow);
      const wide = size * 0.23 * (1 - k * k);
      return [p.clone().addScaledVector(over, -wide), p.addScaledVector(over, wide * 0.35)];
    });
  }
}

/** Both fists into the ground: it cracks to the edge of the blow, slabs jump and fire looks out of the seams. */
function shake(c) {
  const { s, h, tip, warm, blow, edge, atFloor, act, solo } = c;
  const [{ time, r }] = act.cast.events;
  const hold = ease((s - 0.45) / 0.4) * (1 - ease((s - time) / 0.08));
  for (const tag of ['Focus', 'Second']) {
    warm(tip(tag), hold, h * 0.17);
    edge(tag, 0.47, 0.074, h * 0.07, EMBER);
    blow(tag, 0.47, time, h * 0.4, true, 'hot');
  }
  const age = s - time;
  if (age < 0) return;
  const mid = atFloor(mixV(tip('Focus', 0.47), tip('Second', 0.47), 0.5));
  fault(mid, age, r * 1.25, EMBER, 5);
  billow(mid, age, r * 1.45, solo);
  mark(SCORCH, mid, r * 2.3, 1, age / 0.95, [2.2, 0.75, 0.2], 0.4);
  mark(DIRT, mid.clone().add(vector(0, 1, 0)), r * (0.8 + 1.5 * ease(age / 0.3)), 2, age / 0.5, EARTH);
  const sunk = 1 - ease((age - 0.8) / 0.45);
  for (let i = 0; i < (solo ? 18 : 8); i++) fx.toss(mid, i, 63, age, r * 1.2, 2.1, 0.5 * sunk, 0, fx.props.basalt);
}

/** Bile: the pipe coughs, the sac bursts into a crown of slime that falls back over the pool. */
function spew(c) {
  rangedCast(c);
  const { s, h, tip, forward, act, local, atFloor, color, solo } = c;
  const [{ time, r }] = act.cast.events;
  const cough = (s - 0.383 * c.duration) / 0.42;
  if (cough > 0 && cough < 1) {
    const from = tip('Focus', 0.383);
    const way = forward
      .clone()
      .add(vector(0, 0.8, 0))
      .normalize();
    const far = h * (0.45 + 0.7 * ease(cough * 1.7));
    const line = (f) => from.clone().addScaledVector(way, far * f);
    sheets.plume(BREATH, 4.1, 0.1 + 0.88 * cough, ink(color, 1), solo ? 12 : 5, line, (f) => h * (0.12 + 0.42 * f));
    spray(from, cough, way, h * 0.9, color, 19, 'venom', 30);
  }
  const at = atFloor(local(act.reach, 0, 0));
  splash(at, s - time, r, color, solo);
}
function splash(at, age, r, color, solo) {
  if (age < 0 || age > 0.8) return;
  const n = solo ? 11 : 6;
  // sheets of slime rise joined at the foot, curl outward and drop: one wall, not single flames
  const u = age / 0.62;
  for (let i = 0; i < n && u < 1; i++) {
    const a = (i / n) * 6.283 + 0.3 * noise(i);
    const lean = vector(Math.sin(a), 0, Math.cos(a));
    const foot = around(at, a, r * (0.12 + 0.3 * ease(u * 1.6)), 0.05);
    const tall = r * (0.62 + 0.4 * noise(i + 8));
    const path = (f) => {
      const p = foot.clone().addScaledVector(lean, tall * f * (0.35 + 0.9 * u * f));
      p.y += tall * f * (1.5 - 1.1 * f) * Math.sin(Math.PI * Math.min(1, 0.2 + u));
      return p;
    };
    sheets.plume(BREATH, i * 2.3, 0.04 + 0.7 * u, ink(color, 0.8), solo ? 9 : 5, path, (f) => r * (0.95 - 0.35 * f));
  }
  for (let i = 0; i < (solo ? 16 : 6); i++) fx.toss(at, i, 47, age, r * 1.15, 1.9, 0.34, 0.95, fx.props.gob);
  spray(at, age / 0.8, vector(0, 1, 0), r * 1.5, color, 71, 'venom', solo ? 80 : 34);
}

/** Blood on the ground under a wound; it stays until the cast is over. */
function stain(c, p, age, r, seed) {
  if (age < 0) return;
  const left = c.act.cast.duration - c.s;
  spill(c.atFloor(p.clone()), r, seed, age - 0.08, ease(left / 0.35), GORE, 6);
}

/** Out of the sky: torn shadow down the whole line of the dive, then talons through whoever stood there. */
function dive(c) {
  const { s, h, act, local, blow, tip, atFloor, solo, forward } = c;
  const [from, to] = act.cast.rush;
  const [dx, dz] = act.leap ?? [0, 0];
  const gone = sat((s - from) / (to - from));
  const fade = 1 - ease((s - to) / 0.3);
  if (gone > 0 && fade > 0) {
    // `f` 0 where it stooped, 1 at its body; the wake lets go from behind
    const old = 0.75 * ease((s - to + 0.08) / 0.25);
    const wake = (p, f) => p.clone().add(vector(-dx * gone * (1 - f), 1.55 * gone * (1 - f), -dz * gone * (1 - f)));
    for (const [k, wide] of [
      [-0.42, 0.2],
      [0, 0.62],
      [0.42, 0.2],
    ]) {
      const p = local(h * 0.3, h * 0.4, k * h);
      const path = (f) => wake(p, 1 - (1 - old) * f);
      const width = (f) => h * wide * (0.2 + 0.9 * Math.sin(Math.PI * Math.min(1, f + 0.12)));
      sheets.plume(BREATH, 2 + k, 0.2 + 0.7 * (1 - fade), ink([0.1, 0.05, 0.24], 0.75 * fade), 12, path, width);
      curve((f) => wake(p, old + (1 - old) * f), 0, 1, 9, h * 0.03, ink([0.4, 0.28, 0.8], 0.8 * fade));
    }
    for (let i = 0; i < (solo ? 20 : 8); i++) {
      const p = wake(local(0, h * (0.2 + 0.4 * noise(i)), (noise(i + 5) - 0.5) * h), old + (1 - old) * noise(i + 13));
      fx.leaf(p, h * 0.13, 2 * i + 1, s * 7 + i, 1 - fade, [0.067, 0.052, 0.093]);
    }
  }
  const [{ time, r }] = act.cast.events;
  blow('Focus', 0.46, time, h * 0.42, false, 'feather');
  const at = tip('Focus', 0.46);
  rents(c, at, s - time, { tilt: 0.75, size: h * 0.62, count: 3, rgb: [0.62, 0.42, 1] });
  rents(c, at, s - time - 0.07, { tilt: -0.75, size: h * 0.62, count: 3, rgb: [0.62, 0.42, 1] });
  spray(at, (s - time) / 0.6, forward, h * 0.8, BLOOD, 27, 'blood', 40);
  stain(c, at, s - time, 0.8, 5);
  const floor = atFloor(at.clone());
  debris(floor, h * 0.45, s - time, 41, 0.1, solo);
  billow(floor, s - time, r, solo);
}

/** The needle goes in; threads leap from the ground, cross over the victim, and are pulled tight until they snap. */
function sew(c) {
  rangedCast(c);
  const { s, act, local, atFloor, color, solo, tip } = c;
  const [{ time, r }] = act.cast.events;
  const age = s - time;
  if (age < 0) return;
  const at = atFloor(local(act.reach, 0, 0));
  const end = act.cast.duration - time;
  const loose = ease((age - end + 0.16) / 0.16);
  const tight = ease(age / 0.2);
  const n = solo ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + 0.2;
    const peg = around(at, a, r * 0.8, 0.05);
    const far = around(at, a + 2.5 + 0.5 * noise(i), r * 0.8, 0.05);
    const top = 1.1 + 0.9 * noise(i + 3);
    const path = (f) => {
      const p = mixV(peg, far, f);
      // drawn in at the waist as it tightens, humming under the load
      const arch = Math.sin(Math.PI * f);
      p.x += (at.x - p.x) * arch * 0.62 * tight;
      p.z += (at.z - p.z) * arch * 0.62 * tight;
      p.y += top * arch * (1 + 0.03 * Math.sin(s * 60 + i)) + 0.5 * loose * arch;
      return p;
    };
    const grown = sat((age - 0.018 * i) / 0.14);
    curve(path, 0, grown, solo ? 14 : 7, 0.05, ink(color, 1.7 * (1 - loose)), 0, 0.12);
    fx.spark(peg, 0.2, 1.3 * (1 - loose), color);
    if (grown > 0) fx.spark(path(grown), 0.16, 1.8 * (1 - ease((age - 0.2) / 0.2)), [1, 0.7, 0.66]);
  }
  const hand = tip('Focus');
  curve((f) => mixV(hand, at, f).add(vector(0, 1.1 * f, 0)), 0, 1, 8, 0.035, ink(color, 1.2 * (1 - loose)), 0, 0.2);
  const heart = at.clone().add(vector(0, 1.1, 0));
  spray(heart, (age - end + 0.16) / 0.3, vector(0, 1, 0), r * 0.8, color, 57, 'blood', 40);
}

/** Where the soul strikes, cold fire winds up out of the ground round its victim and is drawn off to the caller. */
function lure(c) {
  rangedCast(c);
  const { s, act, local, atFloor, color, solo, tip } = c;
  const [{ time, r }] = act.cast.events;
  const age = s - time;
  const u = age / 0.78;
  if (u <= 0 || u >= 1) return;
  const at = atFloor(local(act.reach, 0, 0));
  for (let i = 0; i < 2; i++)
    mark(TWIRL, at, r * (1.9 - 0.6 * i), 1, 0.25 + 0.75 * u, ink(color, 0.75), i * 2 - age * 9);
  for (let i = 0; i < 6; i++) {
    const v = (u * 1.5 + i / 6) % 1;
    const q = around(at, i * 2.4 + age * 4, r * 0.55 * (1 - 0.5 * v), 0.5 + 2.1 * v);
    mark(FLAME, q, 1.1 + 0.9 * v, i, Math.max(v, u), ink(color, 0.9));
  }
  const hand = tip('Focus');
  const n = solo ? 5 : 3;
  const up = ease(u * 1.7);
  for (let i = 0; i < n; i++) {
    const path = (f) => {
      const a = i * (6.283 / n) + f * 3.4 + age * 6;
      const p = around(at, a, r * (0.8 - 0.62 * f) * (0.55 + 0.45 * up), 0.1 + 2.7 * f * up);
      return p.addScaledVector(hand.clone().sub(p), 0.22 * f * f * u);
    };
    sheets.plume(BREATH, i * 3.1, 0.1 + 0.85 * u, ink(color, 0.7), solo ? 18 : 8, path, (f) => 1.05 - 0.6 * f);
    curve(path, 0, 1, solo ? 14 : 6, 0.05, ink(color, 1.3 * (1 - u)), 0, 0.8);
  }
  billow(at, age, r, solo, [0.05, 0.2, 0.17]);
}

/** Two arms that do not match: each rips three furrows, the second across the first. */
function rend(c) {
  const { s, h, tip, blow, edge, forward, act, solo } = c;
  for (const [k, [tag, phase, tilt]] of [
    ['Focus', 0.46, 0.7],
    ['Second', 0.685, -0.7],
  ].entries()) {
    const at = act.cast.events[k].time;
    edge(tag, phase, 0.075, h * 0.07);
    blow(tag, phase, at, h * 0.34, false, 'blood');
    const p = tip(tag, phase);
    rents(c, p, s - at + 0.03, { tilt, size: h * (0.5 + 0.12 * k), count: 3, rgb: BLOOD, last: 0.42 });
    spray(p, (s - at) / 0.55, forward, h * 0.75, BLOOD, 61 + k * 9, 'blood', solo ? 54 : 24);
    stain(c, p, s - at, 0.75 + 0.25 * k, 31 + k * 8);
  }
}

/** Off the ground and onto the throat: earth thrown back by the hind legs, jaws shut, the body dragged down. */
function tackle(c) {
  const { s, h, tip, blow, edge, act, atFloor, local, forward, solo } = c;
  const [{ time, r }] = act.cast.events;
  debris(atFloor(local(-h * 0.45, 0, 0)), h * 0.55, s - time + 0.2, 13, 0, solo);
  edge('Focus', 0.46, 0.05, h * 0.05);
  blow('Focus', 0.46, time, h * 0.42, false, 'blood');
  const p = tip('Focus', 0.46).add(vector(0, h * 0.2, 0));
  // upper and lower fangs close on each other
  const up = vector(0, h * 0.2 * (1 - sat((s - time + 0.05) / 0.09)), 0);
  rents(c, p.clone().add(up), s - time + 0.05, { tilt: 0.16, size: h * 0.8, count: 2, rgb: BLOOD, last: 0.45 });
  rents(c, p.clone().sub(up), s - time + 0.05, { tilt: -0.16, size: h * 0.8, count: 2, rgb: BLOOD, last: 0.45 });
  spray(p, (s - time) / 0.6, forward, h * 1.1, BLOOD, 83, 'blood', solo ? 60 : 26);
  stain(c, p, s - time, 0.95, 47);
  const floor = atFloor(local(act.reach, 0, 0));
  debris(floor, h * 0.6, s - time - 0.12, 29, 0.25, solo);
  billow(floor, s - time - 0.12, r, solo);
}

/** Left, then right: the first staggers, the second breaks the ground under whoever is left standing. */
function twin(c) {
  const { s, h, tip, warm, blow, edge, act, atFloor, solo, forward } = c;
  for (const [k, [tag, phase]] of [
    ['Focus', 0.352],
    ['Second', 0.626],
  ].entries()) {
    const { time, r } = act.cast.events[k];
    warm(tip(tag), ease((s - time + 0.4) / 0.3) * (1 - ease((s - time) / 0.06)), h * 0.17);
    edge(tag, phase, 0.07, h * 0.09, EMBER);
    blow(tag, phase, time, h * (0.34 + 0.1 * k), false, 'hot');
    const p = tip(tag, phase);
    const floor = atFloor(p.clone());
    spray(p, (s - time) / 0.4, forward, h * 0.9, EMBER, 17 + k * 30, 'spark', solo ? 44 : 18);
    billow(floor, s - time, r * (0.7 + 0.5 * k), solo);
    if (k) fault(floor, s - time, r * 0.85, EMBER, 9);
    if (k) debris(floor, h * 0.55, s - time, 53, 0.05, solo);
  }
}

export const TROOP_ACTS = { shake, spew, dive, sew, lure, rend, tackle, twin };
