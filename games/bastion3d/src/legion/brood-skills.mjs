// The brood mother's skills: scythe limbs that stab by turns, silk that catches and hauls, a leap that ends in a web.
import { groundY } from '../world/heights.ts';
import { ease, ink, mixV, vector } from './geometry.mjs';
import { curve, debris, fx, sheets, spray } from './oak-fx.mjs';
import { SLASH } from './oak-sheet.mjs';
import { noise, sat } from './stage.mjs';
import { BILE, puff, spill } from './stamps.mjs';

const SILK = [0.95, 0.86, 0.66];
const AMBER = [1, 0.47, 0.07];
const EDGE = [0.98, 0.62, 0.26];
const DUST = [0.2, 0.165, 0.13];
/** Phases of the stabbing clip at which the right and the left blade are out farthest. */
const STAB = { Focus: 0.47, Second: 0.56 };

const onGround = (p, y = 0) => {
  p.y = groundY(p.x, p.z) + y;
  return p;
};

/** One thrust: the blade's own path drawn from its joint to its tip, a cut left hanging, blood behind the victim. */
function thrust(c, tag, at, size = 1) {
  const { s, h, tip, solo, forward, side, blow } = c;
  const phase = STAB[tag];
  const joint = tag === 'Focus' ? 'Elbow0' : 'Elbow1';
  const u = (s - at) / 0.17;
  blow(tag, phase, at, h * 0.2 * size, false, 'blood');
  if (u < -0.35 || u >= 1) return;
  const from = phase - 0.026;
  const open = sat(1 + u * 2.6);
  sheets.strip(SLASH, at * 9, ease(u) * 0.95, ink(EDGE, 0.95), solo ? 18 : 8, (f) => {
    const k = from + (phase - from) * open * (1 - f);
    return [mixV(tip(joint, k), tip(tag, k), 0.35), mixV(tip(joint, k), tip(tag, k), 1.05)];
  });
  if (u < 0) return;
  // the point goes on through: a needle of torn air
  const p = tip(tag, phase);
  const lean = tag === 'Focus' ? -0.25 : 0.25;
  for (let i = 0; i < 2; i++) {
    const path = (f) =>
      p
        .clone()
        .addScaledVector(forward, h * size * (0.42 - 0.85 * f))
        .addScaledVector(side, lean * h * 0.3 * f * f + 0.05 * (i - 0.5))
        .add(vector(0, h * 0.24 * f * f, 0));
    curve(
      path,
      0,
      1,
      solo ? 10 : 5,
      h * 0.045 * (1 - 0.4 * i) * (1 - ease(u)),
      ink(i ? AMBER : SILK, 1.35 * (1 - u)),
      0,
      0.9,
    );
  }
}

/** Amber venom beads on the blades while they are drawn back. */
function prime(c, from, to) {
  const k = ease((c.s - from) / 0.2) * (1 - ease((c.s - to) / 0.08));
  if (k <= 0.01) return;
  for (const tag of ['Focus', 'Second']) {
    const p = c.tip(tag);
    fx.spark(p, c.h * 0.1 * k, 0.55 * k, AMBER);
    fx.spark(p, c.h * 0.03 * k, 1.5 * k, [1, 0.8, 0.5]);
    fx.drop(p.clone().add(vector(0, -0.06 - 0.5 * ((c.s * 2.3) % 1) ** 2, 0)), 0.07 * k, 0.1, [0.5, 0.24, 0.02]);
  }
}

function pierce(c) {
  const [a, b] = c.act.cast.events;
  prime(c, 0.15, a.time - 0.08);
  thrust(c, 'Focus', a.time);
  thrust(c, 'Second', b.time);
}

function flurry(c) {
  const { events } = c.act.cast;
  prime(c, 0.15, events[0].time - 0.08);
  events.forEach((e, i) => {
    const tag = i % 2 ? 'Second' : 'Focus';
    thrust(c, tag, e.time, 1.2);
    // every stab leaves the air torn across the last one, the sixth widest
    const p = c.tip(tag, STAB[tag]).add(vector(0, 0.25 * noise(i), 0));
    c.gash(p, c.s - e.time, c.h * (i === 5 ? 0.62 : 0.4), i % 2 ? -0.75 : 0.75, 0, i * 4.3);
  });
  const end = events[events.length - 1];
  const age = c.s - events[0].time;
  const at = onGround(c.local(end.x, 0, 0));
  if (age < 0) return;
  for (let i = 0; i < (c.solo ? 9 : 4); i++) {
    const u = (age - i * 0.07) / 0.7;
    const q = at.clone().addScaledVector(c.side, (noise(i) - 0.5) * 2.4);
    puff(q.add(vector(0, 0.35 + 0.5 * sat(u), 0)), 0.8 + 0.9 * sat(u), i, u, DUST);
  }
  spill(at, 0.9, 3, age - 0.2, 1 - ease((c.s - c.act.cast.duration + 0.3) / 0.3), BILE, 5);
}

/** Threads round a body, pulled tight. */
function cocoon(at, tight, gain, solo) {
  for (let j = 0; j < (solo ? 7 : 4); j++) {
    const y = 0.3 + j * 0.24;
    const path = (f) => {
      const w = f * 7.5 + j * 1.7;
      const r = 0.75 - 0.33 * tight + 0.06 * Math.sin(w * 3 + j);
      return at.clone().add(vector(Math.sin(w) * r, y + 0.13 * Math.sin(w + j), Math.cos(w) * r));
    };
    curve(path, 0, 1, solo ? 18 : 9, 0.045, ink(SILK, 0.8 * gain), 0, 0.1);
  }
}

/** Silk drawn out between the hands before it flies. */
function spin({ s, h, solo }, palms, gain) {
  if (gain <= 0) return;
  for (let i = 0; i < (solo ? 9 : 4); i++) {
    const sag = h * (0.05 + 0.13 * noise(i)) * (0.4 + 0.6 * Math.sin(s * 5 + i)) * (i % 2 ? 1 : -1);
    const path = (f) => mixV(palms[0], palms[1], f).add(vector(0, Math.sin(Math.PI * f) * sag, 0));
    curve(path, 0, 1, 9, 0.032, ink(SILK, 0.9 * gain), 0, 0.05);
  }
}
/** The threads from both palms to `body`, their far end knit into a net. `out`, `pull`, `loose`: 0..1. */
function net({ s, h, solo, side }, palms, body, out, pull, loose) {
  const count = solo ? 16 : 7;
  const threads = Array.from({ length: count }, (_, i) => {
    const a = i * 2.399;
    const spread = h * 0.2 * noise(i + 3) * (1 - 0.6 * pull);
    const end = body.clone().add(vector(Math.sin(a) * spread, 0.35 + 1.4 * noise(i), Math.cos(a) * spread));
    const slack = (1 - out) * 0.9 + 0.25 * loose;
    return (f) => {
      const p = mixV(palms[i % 2], end, f * out);
      p.y -= Math.sin(Math.PI * f) * slack * (0.4 + noise(i));
      return p.addScaledVector(side, Math.sin(f * 9 + i - s * 30) * 0.07 * Math.sin(Math.PI * f) * (1 - pull * 0.7));
    };
  });
  threads.forEach((path, i) => {
    curve(path, 0, 1, solo ? 16 : 8, i % 3 ? 0.03 : 0.06, ink(SILK, 0.95 * (1 - loose)), 0, 0.1);
  });
  for (let j = 0; j < (solo ? 6 : 2); j++) {
    const along = 0.45 + 0.1 * j;
    const rung = (f) => {
      const at = Math.min(count - 1.001, f * (count - 1));
      const k = Math.floor(at);
      return mixV(threads[k](along), threads[k + 1](along), at - k);
    };
    curve(rung, 0, 1, count * 2, 0.026, ink(SILK, 0.75 * (1 - loose)), 0, 0);
  }
}

function snarl(c) {
  const { s, tip, local, act } = c;
  const [{ time }] = act.cast.events;
  const [cast, bite, home] = [time - 0.4, time - 0.24, time + 0.3];
  const gone = act.cast.duration - 0.3;
  const palms = [tip('RWrist'), tip('LWrist')];
  if (s < bite) spin(c, palms, ease((s - 0.2) / 0.3));
  if (s < cast) return;
  const pull = sat((s - time) / (home - time));
  const far = act.reach + (Math.min(act.reach, 2.2) - act.reach) * pull;
  const loose = ease((s - gone) / 0.3);
  const body = onGround(local(far, 0, 0));
  net(c, palms, body, sat((s - cast) / (bite - cast)), pull, loose);
  if (s >= bite) caught(c, body, s - bite, 1 - loose);
  if (pull > 0) scrape(c, far, pull, s - time);
}
/** Whoever is in the net: wound round, sprayed with venom. */
function caught({ solo, shine }, body, age, gain) {
  cocoon(body, ease(age / 0.2), gain, solo);
  const chest = body.clone().add(vector(0, 1, 0));
  shine(chest, 1.6 * gain, 1);
  spray(chest, age / 0.4, vector(0, 1, 0), 1.6, AMBER, 9, 'spark', 22);
}
/** The dust he is dragged through. */
function scrape({ local }, far, pull, age) {
  for (let i = 0; i < 8; i++) {
    const q = onGround(local(far + i * 0.4 * pull, 0, (noise(i) - 0.5) * 0.8), 0.15);
    fx.dust(q, 0.5 + 0.35 * i * pull, i + 3, sat(age / 0.8) * 0.9 + 0.05, DUST);
  }
}

/** A web flung over the ground: spokes first, then the rounds. */
function web(p, age, r, fade, solo) {
  if (age <= 0 || fade <= 0) return;
  const open = 1 - (1 - sat(age / 0.2)) ** 3;
  const n = solo ? 11 : 7;
  const at = (a, rho) => onGround(p.clone().add(vector(Math.sin(a) * rho, 0, Math.cos(a) * rho)), 0.09);
  const spoke = (i) => (i / n) * 6.2832 + 0.22 * noise(i % n);
  const c = ink(SILK, 0.62 * fade);
  for (let i = 0; i < n; i++) {
    const rim = r * (0.85 + 0.3 * noise(i));
    curve((f) => at(spoke(i), rim * open * f), 0, 1, 4, 0.05, c, 0, 0.15);
    const next = spoke(i + 1) + (i === n - 1 ? 6.2832 : 0);
    const rings = solo ? 5 : 3;
    for (let j = 1; j <= rings * Math.min(1, open / 0.9); j++) {
      const rho = (r * j * 0.9) / rings;
      const path = (f) => at(spoke(i) + (next - spoke(i)) * f, rho * (1 - 0.13 * Math.sin(Math.PI * f)));
      curve(path, 0, 1, 3, 0.036, c, 0, 0);
    }
  }
}

/** Two threads stay tied to where she left the ground. */
function tether({ tip }, start, gone, fade) {
  for (const name of ['RWrist', 'LWrist']) {
    const hand = tip(name);
    const path = (f) => mixV(start, hand, f).add(vector(0, -0.5 * Math.sin(Math.PI * f) * (1 - gone * 0.6), 0));
    curve(path, 0, 1, 12, 0.04, ink(SILK, 0.9 * fade), 0, 0.2);
  }
}

function descend(c) {
  const { s, h, act, local, solo } = c;
  const [from, to] = act.cast.rush;
  const [{ time, r }] = act.cast.events;
  const [dx, dz] = act.leap ?? [0, 0];
  const gone = sat((s - from) / (to - from));
  prime(c, 0.15, time - 0.08);
  debris(onGround(local(-Math.hypot(dx, dz) * gone, 0, 0)), h * 0.32, s - from, 11, 0, false);
  if (gone > 0 && s < to + 0.2)
    tether(c, onGround(local(-Math.hypot(dx, dz) * gone, 0, 0), 0.1), gone, 1 - ease((s - to) / 0.2));
  thrust(c, 'Focus', time, 1.4);
  thrust(c, 'Second', time + 0.07, 1.4);
  const age = s - time;
  if (age < 0) return;
  const at = onGround(local(Math.max(0.6, act.reach - Math.hypot(dx, dz)), 0, 0));
  debris(at, h * 0.45, age, 37, 0.2, solo);
  web(at, age, r * 1.25, 1 - ease((s - act.cast.duration + 0.28) / 0.28), solo);
  for (let i = 0; i < 8; i++) {
    const u = age / 0.8;
    const a = i * 0.785;
    const q = at
      .clone()
      .add(vector(Math.sin(a), 0, Math.cos(a)).multiplyScalar(r * (0.4 + 0.9 * (1 - (1 - sat(u)) ** 3))));
    puff(onGround(q, 0.4), 1.1 + sat(u), i, u, DUST);
  }
}

/** Venom gathers on the points and falls, the sigils pulse like a second heart, threads trail from the rags. */
function broodAura({ P, h, fury, alive, tools, trail, wind, t, duration }) {
  const { beat, drip, rise, flick } = tools;
  const pulse = beat(0.8);
  for (let i = 0; i < 2; i++) {
    fx.spark(P(`Sigil${i}`), h * 0.05, (0.22 + 0.5 * pulse + 0.6 * fury) * alive, AMBER, 1.6);
    const tip = P(`Tip${i}`);
    drip(tip, i * 5 + 1, 1.3 + 0.3 * i, h * 0.011, [0.46, 0.22, 0.02]);
    fx.spark(tip, h * 0.028, (0.35 + 1.1 * fury) * alive * flick(i), AMBER);
    if (fury > 0.05) trail(tip, wind.clone().normalize(), h * 0.008, AMBER, 0.9 * fury, i * 3);
    rise(P(`Wrist${i}`), 2, h * 0.1, h * 0.03, 1.9, i * 11 + 3, (q, u, z, k) =>
      fx.vapour(q, z * (0.7 + 1.5 * u) * alive, k + i * 4, 0.3 + 0.7 * u, [0.13, 0.085, 0.035]),
    );
    const from = P(`Rag${i}`);
    const turns = Math.max(1, Math.round(duration * 0.5));
    for (let j = 0; j < 2; j++) {
      const path = (f) => {
        const w = 6.2832 * (t * turns + f * 0.5) + j * 2 + i;
        return from
          .clone()
          .addScaledVector(wind, h * 0.16 * f)
          .add(vector(Math.sin(w) * 0.07 * f, -h * 0.09 * f + Math.cos(w) * 0.05 * f, Math.cos(w) * 0.07 * f));
      };
      curve(path, 0, 1, 6, 0.016, ink(SILK, 0.5 * alive), 0, 0.7);
    }
  }
  fx.spark(P('Dome'), h * 0.085, (0.16 + 0.4 * fury) * alive * flick(7, 3), AMBER);
}

const BROOD_ACTS = { pierce, flurry, snarl, descend };

export { BROOD_ACTS, broodAura };
