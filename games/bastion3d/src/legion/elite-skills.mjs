// The skills of the horde's elites, drawn from the seconds of the cast: axe and chain, jaws, voice.
import { SOUND_BLADES } from '../data/host-skills.ts';
import { groundY } from '../world/heights.ts';
import { CHAIN_HEAT, ironLine } from './chains.mjs';
import { fan, inhale, ringFront, soundBlade } from './elite-voice.mjs';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { curve, debris, fx, halo, sheets, spray } from './oak-fx.mjs';
import { SLASH } from './oak-sheet.mjs';
import { tongue } from './plume.mjs';
import { noise, sat } from './stage.mjs';
import { TROOP_ACTS } from './troop-skills.mjs';

const HOOK = { out: 0.92, bite: 1.1, pull: 1.3, home: 1.6, gone: 1.95, keep: 2.3 };

function behead(c) {
  const { s, h, blow, tip, warm, forward, side, atFloor, local } = c;
  const hold = ease((s - 0.3) / 0.5) * (1 - ease((s - 1.09) / 0.1));
  warm(tip('Edge'), hold, h * 0.24);
  for (let i = 0; i < 5; i++) {
    // Fire climbs the raised blade while it hangs.
    const u = (s * 2.1 + i * 0.37) % 1;
    if (hold > 0.05)
      tongue(mixV(tip('Grip'), tip('Edge'), 0.72 + i * 0.08), h * 0.2 * hold, h * 0.09, u, i * 3.1, ink(FIRE, 1));
  }
  sweep(c, 0.36, 0.474, 1.09, 0.42);
  blow('Edge', 0.475, 1.09, h * 0.42, true, 'hot');
  split(c, atFloor(local(3.4, 0, 0)), forward, side, 6.4, s - 1.1);
}

/** The ground opens along `forward`: a dark jagged cut, embers in it and fire leaping out of its wider places. */
function split(c, from, forward, side, length, age, size = 1) {
  if (age < 0 || age > 1.3) return;
  const n = c.solo ? 15 : 8;
  const step = length / n;
  const cool = 1 - ease((age - 0.25) / 0.8);
  const seed = from.x * 3 + forward.x * 7;
  const at = (k) => {
    const p = from.clone().addScaledVector(forward, (k + 0.5 * (noise(k + seed) - 0.5)) * step);
    p.addScaledVector(side, k ? 0.62 * size * (noise(k * 3 + seed) - 0.5) : 0);
    p.y = groundY(p.x, p.z) + 0.05;
    return p;
  };
  for (let k = 0; k < n; k++) {
    const since = age - 0.014 * k;
    if (since < 0) break;
    const p = at(k);
    const g = noise(k * 5 + seed);
    const w = 0.17 * size * (1 - (0.7 * k) / n) * (0.6 + 0.8 * g);
    curve((f) => mixV(p, at(k + 1), f), 0, 1, 1, w, ink([1, 0.13 * cool + 0.02, 0.012], 1.5 * cool), 0.02, 0);
    if (g > 0.3) flare(p, size * (2 - (0.9 * k) / n), size, since / (0.3 + 0.3 * g), g, k, forward);
    if (k % 2 === 0) fx.toss(p, k, 57, since, 1.1 * size, 0.9 * size, 0.34 * size * cool, 0);
    if (k % 2) fx.dust(p, size * (0.7 + 1.5 * since), k, since / 0.9, [0.17, 0.12, 0.09]);
  }
}
const FIRE = [1, 0.2, 0.035];
/** Two tongues out of one gap, the inner one brighter. */
function flare(p, tall, size, u, g, k, forward) {
  if (u >= 1) return;
  for (let j = 0; j < 2; j++)
    tongue(
      p,
      tall * (0.35 + 0.9 * g) * (1 - 0.35 * j),
      size * (1.05 - 0.3 * j),
      u,
      k * 2.7 + j * 5,
      ink(FIRE, j ? 0.95 : 0.6),
      forward.clone().multiplyScalar(0.25 + 0.4 * g),
    );
}

/** The path of the axe head, red as forge scale: it is there for the blow and gone with it. */
function sweep({ tip, s, solo }, from, to, sec, width) {
  const u = (s - sec) / 0.2;
  if (u < -0.6 || u >= 1) return;
  const open = sat(1 + u * 1.6);
  const n = solo ? 40 : 14;
  sheets.strip(SLASH, 2.1, ease(u) * 0.95, ink(FIRE, 0.62), n, (f) => {
    const k = to - (to - from) * f * (1 - 0.5 * sat(u));
    const at = from + (k - from) * open;
    const g = tip('Grip', at);
    const p = tip('Edge', at);
    return [mixV(g, p, 1.04 - width * (1 - 0.6 * f)), mixV(g, p, 1.04)];
  });
}

function drag(c) {
  const { s, h, tip, warm, color, forward, side, local, act, shine } = c;
  const hand = tip('Edge');
  const reach = act.reach;
  sweep(c, 0.4, 0.49, 0.95, 0.3);
  warm(hand, 0.8 * ease((s - 0.35) / 0.4) * (1 - ease((s - HOOK.gone) / 0.1)), h * 0.17);
  if (s < 0.3 || s > HOOK.gone) return;
  if (s < HOOK.out) {
    // The slack chain swings round the axe head before it goes.
    const far = h * 0.42 * ease((s - 0.3) / 0.3);
    const turn = s * 15;
    const path = (f) =>
      hand
        .clone()
        .addScaledVector(side, Math.sin(turn - f * 2.2) * far * f)
        .add(vector(0, (Math.cos(turn - f * 2.2) - 0.25) * far * f, 0));
    ironLine(path, c.solo ? 9 : 5, 3, 0.2);
    curve(path, 0, 1, 7, 0.06, ink(CHAIN_HEAT, 1.5), 0, 0.5);
    return;
  }
  const out = 1 - (1 - sat((s - HOOK.out) / (HOOK.bite - HOOK.out))) ** 2;
  const home = sat((s - HOOK.pull) / (HOOK.home - HOOK.pull));
  const back = ease((s - HOOK.home) / (HOOK.gone - HOOK.home));
  const held = reach + (Math.min(reach, HOOK.keep) - reach) * home;
  const hook = local(held, 1.15, 0);
  const end = mixV(hand, hook, out * (1 - back));
  const slack = (1 - out) * 0.9 + 0.05 + 0.5 * back;
  const path = (f) => {
    const p = mixV(hand, end, f);
    p.y -= Math.sin(Math.PI * f) * slack * 0.5;
    return p.addScaledVector(side, Math.sin(f * 11 - s * 34) * Math.sin(Math.PI * f) * slack * 0.32);
  };
  ironLine(path, Math.min(c.solo ? 34 : 16, Math.ceil(held * 3.6)), 1, 0.24);
  curve(path, 0, 1, c.solo ? 16 : 7, 0.07, ink(CHAIN_HEAT, 1.7 * (1 - back)), 0, 0.42);
  shine(end, 5 * (1 - back), 1);
  spray(hook, (s - HOOK.bite) / 0.35, forward.clone().negate(), 1.2, color, 21, 'spark', 26);
  spray(hook, (s - HOOK.pull) / 0.45, forward.clone().negate(), 1.3, color, 33, 'blood', 26);
  if (home > 0)
    for (let i = 0; i < 7; i++) {
      // Heels plough the ground on the way in.
      const p = local(held + i * 0.35 * home, 0, (noise(i) - 0.5) * 0.7);
      p.y = groundY(p.x, p.z) + 0.1;
      fx.dust(p, 0.45 + 0.3 * i * home, i + 3, sat((s - HOOK.pull) / 0.8) * 0.9 + 0.05, [0.21, 0.16, 0.12]);
    }
}

function quake(c) {
  const { s, h, tip, warm, blow, local, atFloor } = c;
  warm(tip('Edge'), ease((s - 0.2) / 0.4) * (1 - ease((s - 0.8) / 0.1)), h * 0.2);
  sweep(c, 0.36, 0.474, 0.8, 0.42);
  blow('Edge', 0.475, 0.8, h * 0.5, true, 'hot');
  const age = s - 0.8;
  if (age < 0 || age > 1) return;
  const from = atFloor(local(0.9, 0, 0));
  for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + 0.5 * noise(k + 2);
    const way = vector(Math.sin(a), 0, Math.cos(a));
    const far = 2 + 1.9 * noise(k + 11);
    split({ ...c, solo: false }, from.clone().addScaledVector(way, 0.5), way, vector(way.z, 0, -way.x), far, age, 0.72);
  }
  // White-hot rivets, thrown wide.
  for (let i = 0; i < (c.solo ? 26 : 10); i++)
    fx.toss(from, i, 77, age, 5, 2.6, 0.3 * (1 - ease((age - 0.6) / 0.4)), 1 - ease(age / 0.8), fx.props.basalt);
  debris(from, h * 0.62, age, 31, 0, c.solo);
}

function maul(c) {
  const { s, h, blow, tip, edge, gash, forward, color } = c;
  for (const [tag, phase, at] of [
    ['Focus', 0.352, 0.65],
    ['Second', 0.694, 1.22],
  ]) {
    edge(tag, phase, 0.09, h * 0.05);
    blow(tag, phase, at, h * 0.36, false, 'blood');
    const p = tip(tag, phase);
    for (let i = 0; i < 3; i++) gash(p, s - at - i * 0.02, h * 0.42, 0.4 - 0.4 * i, (i - 1) * 0.4, i * 3.7 + at);
  }
  // The second head tears sideways and does not let go at once.
  const p = tip('Second', 0.694);
  spray(p, (s - 1.24) / 0.6, forward, h * 0.8, color, 91, 'blood', 56);
  spray(p, (s - 1.4) / 0.5, vector(0, 1, 0), h * 0.45, color, 47, 'blood', 30);
}

function pounce(c) {
  const { s, h, blow, tip, gash, anchor, act, atFloor, local, side } = c;
  const [from, to] = act.cast.rush;
  const [dx, dz] = act.leap ?? [0, 0];
  const gone = sat((s - from) / (to - from));
  const fade = 1 - ease((s - to + 0.04) / 0.2);
  const track = (p, f) => {
    const q = p.clone().add(vector(-dx * gone * f, 0, -dz * gone * f));
    q.y += Math.sin(Math.PI * f) * 0.35;
    return q;
  };
  if (gone > 0 && fade > 0) {
    // Its eyes write the leap into the air; the body follows as torn shadow.
    for (let i = 0; i < 4; i++) {
      const eye = anchor(`Eye${i}`);
      curve((f) => track(eye, f), 0, 1, c.solo ? 14 : 6, h * 0.022, ink([1, 0.03, 0.02], 1.7 * fade), 0, 0.92);
    }
    for (let i = 0; i < (c.solo ? 16 : 7); i++) {
      const f = (i + 0.5) / 16;
      const q = track(local(-0.2, h * (0.25 + 0.4 * noise(i)), (noise(i + 5) - 0.5) * 0.8), f);
      fx.vapour(q, h * (0.2 + 0.2 * noise(i)) * fade, i, 0.2 + 0.5 * f, [0.2, 0.014, 0.018]);
    }
  }
  const off = atFloor(local(-Math.hypot(dx, dz) * gone, 0, 0));
  debris(off, h * 0.3, s - from, 13, 0, false);
  blow('Focus', 0.47, to + 0.02, h * 0.42, false, 'blood');
  debris(atFloor(local(0.8, 0, 0)), h * 0.34, s - to, 29, 0.3, c.solo);
  const p = tip('Focus', 0.47);
  for (let i = 0; i < 4; i++)
    gash(p.clone().addScaledVector(side, (i - 1.5) * 0.2), s - to - i * 0.015, h * 0.5, 0.6, 0, i * 5.1);
}

function howl(c) {
  const { s, h, anchor, forward, local, atFloor } = c;
  const gain = ease((s - 0.34) / 0.1) * (1 - ease((s - 1.02) / 0.3));
  const red = [1, 0.07, 0.04];
  for (let i = 0; i < 2 && gain > 0.01; i++) {
    const maw = anchor(`Maw${i}`);
    halo(maw, h * 0.1, red, 1.3 * gain);
    // The cry leaves the throats as red breath, thinning as it climbs.
    const path = (f) =>
      maw
        .clone()
        .addScaledVector(forward, h * 0.75 * f)
        .addScaledVector(c.side, h * (i ? 0.16 : -0.16) * f)
        .add(vector(0, h * 0.8 * f, 0));
    for (let k = 0; k < (c.solo ? 16 : 6); k++) {
      const u = (s * 1.7 + noise(k + i * 9)) % 1;
      const q = path(u).addScaledVector(c.side, h * 0.3 * u * (noise(k + 4) - 0.5));
      fx.vapour(q, h * (0.09 + 0.36 * u) * gain, k, 0.15 + 0.75 * u, [0.34 - 0.2 * u, 0.035, 0.035]);
      if (k % 4 === 0) fx.spark(q, h * 0.025 * (1 - u), 1.5 * gain, red, 1.5);
    }
  }
  const feet = atFloor(local(0.3, 0, 0));
  for (let i = 0; i < 14; i++) {
    // The ground dust runs from under it.
    const u = sat((s - 0.4) / 0.9);
    const a = i * 2.399;
    const q = feet
      .clone()
      .add(vector(Math.cos(a), 0, Math.sin(a)).multiplyScalar(h * (0.3 + 1.3 * (1 - (1 - u) ** 2))));
    q.y = groundY(q.x, q.z) + 0.2;
    fx.dust(q, h * (0.16 + 0.22 * u), i, u, [0.2, 0.13, 0.11]);
  }
}

function wail(c) {
  inhale(c, 0.15, 1.02);
  for (const e of c.act.cast.events) fan(c, e, c.s - e.time + 0.06);
}

function sever(c) {
  const { s, h, tip, warm } = c;
  SOUND_BLADES.leave.forEach((at, i) => {
    const near = 1 - sat(Math.abs(s - at + 0.05) / 0.14);
    warm(tip(i % 2 ? 'RWrist' : 'LWrist'), near, h * 0.14);
    soundBlade(c, i, s - at, SOUND_BLADES);
  });
}

function dirge(c) {
  inhale(c, 0.1, 0.98);
  const p = c.atFloor(c.local(0, 0, 0));
  for (const e of c.act.cast.events) ringFront(p, (c.s - e.time + 0.1) / 0.5, e.r, c.color, 1, c.solo, true);
}

/** The worm goes under: soil bursts where it dives and comes up, and heaps over its back between. */
function burrow(c) {
  const { s, h, act, atFloor, local, blow } = c;
  const [from, to] = act.cast.rush;
  const far = Math.hypot(...(act.leap ?? [0, 0]));
  const gone = far * sat((s - from) / (to - from));
  debris(atFloor(local(-gone, 0, 0)), h * 1.15, s - 0.18, 17, 0.1, c.solo);
  if (s > from && s < to + 0.5)
    for (let i = 0; i < 9; i++) {
      const p = atFloor(local(-i * 0.42, 0, 0));
      if (i * 0.42 < gone) fx.toss(p, i, 40 + (i % 5), 0.05 + i * 0.05 + sat(s - to), 0.85, 0.6, 0.55, 0.1);
      if (i * 0.42 < gone) fx.dust(p, 0.95 + 0.14 * i, i, 0.1 + 0.08 * i, [0.17, 0.115, 0.075]);
    }
  debris(atFloor(local(0.3, 0, 0)), h * 1.5, s - to - 0.06, 23, 0.1, true);
  blow('Focus', 0.45, 1.12, h * 0.8, true, 'hot');
}

const ACTS = { behead, drag, quake, maul, pounce, howl, wail, sever, dirge, burrow, ...TROOP_ACTS };

export { ACTS, split };
