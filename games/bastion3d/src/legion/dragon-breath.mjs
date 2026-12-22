// Horde combat • dragon-breath
import { HOAR, pulseMark, seethe } from './boss-effects.mjs';
import { fault } from './fracture.mjs';
import { bell, ease, ink, mixV } from './geometry.mjs';
import { fx, halo, sheets, spray } from './oak-fx.mjs';
import { BREATH } from './oak-sheet.mjs';
import { tongue } from './plume.mjs';
import { noise, sat } from './stage.mjs';
import { castPhase } from './timing.mjs';

// A stream sampled by elapsed time. Its near end stays in the mouth. Its leading edge arrives in
// the same frame as each successive hit; the tail leaves the mouth before the ground flare dies.
function trialBreath(c, cast) {
  const { time, fw, side, floor, tip } = c;
  const ice = cast.key === 'W';
  const col = ice ? HOAR : c.hue;
  for (const head of ice ? [2, 4] : [1]) {
    const socket = head === 1 ? 'Focus' : head === 2 ? 'FocusL' : 'FocusR';
    const events = cast.events.filter((e) => e.head === head);
    const first = events[0];
    const last = events.at(-1);
    const travel = first.time - first.release;
    const from = first.release;
    const until = last.time;
    const gain = bell(time, from - 0.83, from - 0.03, ice ? last.release : until - 0.23, until + 0.004);
    breathCharge(gain, tip, socket, col, ice, c, time, side);
    breathJet(time, from, until, first, events, floor, ice, travel, tip, socket, cast, side, head, col);
    breathImpact(events, time, floor, col, ice, head, fw);
  }
}

function breathCharge(gain, tip, socket, col, ice, c, time, side) {
  if (gain > 0) {
    const origin = tip(socket);
    pulseMark(origin, col, ice ? 0x57c3ff : c.hex, 0.91 * gain, 1.27);
    for (let i = 0; i < 13; i++) {
      const u = (time * 1.45 + noise(i + 34)) % 1;
      const d = (1 - u) * 1.151;
      const a = i * 2.399 + time * 1.08;
      const q = origin.clone().addScaledVector(side, d * Math.sin(a));
      q.y += d * Math.cos(a);
      fx.spark(q, 0.133, gain * 1.22, col);
    }
  }
}

function breathJet(time, from, until, first, events, floor, ice, travel, tip, socket, cast, side, head, col) {
  if (time >= from && time < until + 0.26) {
    const k = sat((time - first.time) / (until - first.time)) * (events.length - 1);
    const a = events[Math.floor(k)];
    const b = events[Math.ceil(k)];
    const end = mixV(floor(a.x, a.z), floor(b.x, b.z), k % 1);
    if (!ice) end.y += 0.47;
    const hi = sat((time - from) / travel);
    const lo = ease((time - until + 0.017) / 0.244);
    const clamp = 1 - ease((time - until + 0.02) / 0.266);
    if (hi > lo) {
      const line = (f) => {
        const u = lo + f * (hi - lo);
        const origin = tip(socket, castPhase(cast, time - u * travel));
        const q = mixV(origin, end, u);
        const lift = Math.sin(Math.PI * u);
        q.y += lift * ((ice ? 0.28 : 0.063) + 0.095 * Math.sin(21 * u - time * 17));
        return q.addScaledVector(side, lift * 0.111 * Math.sin(u * 15 + time * 14));
      };
      sheets.plume(
        BREATH,
        head * 1.71,
        0.055,
        ink(col, 0.98 * clamp),
        19,
        line,
        (f) => (ice ? 0.36 : 0.56) + f * (ice ? 1.39 : 1.93),
      );
      sheets.plume(
        BREATH,
        head * 3.55,
        0.177,
        ink(ice ? [0.74, 0.94, 1] : [0.78, 0.48, 1], 0.88 * clamp),
        16,
        line,
        (f) => 0.23 + f * 0.67,
      );
      breathSparks(time, line, side, clamp, ice, col);
      halo(line(1), 1.25, col, clamp);
    }
  }
}

function breathSparks(time, line, side, clamp, ice, col) {
  for (let j = 0; j < 19; j++) {
    const u = (noise(j + 17) + time * 2.416) % 1;
    const v = line(u);
    const d = 0.18 + 0.41 * u;
    v.y += d * Math.cos(j + time * 9);
    v.addScaledVector(side, d * Math.sin(j * 4 + time * 7));
    fx.vapour(v, d * 1.6 * clamp, j + 3, 0.58 * u + 0.18, ice ? [0.235, 0.417, 0.515] : [0.126, 0.043, 0.229]);
    fx.spark(v, 0.092, 1.55 * clamp, col);
  }
}

function breathImpact(events, time, floor, col, ice, head, fw) {
  for (const e of events) {
    const age = time - e.time;
    const p = floor(e.x, e.z);
    if (age < 0) {
      if (age > -0.25) seethe(p, ease(1 + age / 0.25), 0.76, e.order, col);
      continue;
    }
    if (age > 1.44) continue;
    const g = 1 - ease((age - 0.46) / 0.87);
    breathSplash(ice, e, head, age, p, fw, g, col);
  }
}

function breathSplash(ice, e, head, age, p, fw, g, col) {
  if (ice) {
    const seed = e.order * 3 + head;
    const size = ease(age / 0.125) * (1 - ease((age - 1.08) / 0.32));
    fx.props.frost.push(
      p.x,
      p.y - 0.056,
      p.z,
      0.42 * size,
      (0.61 + noise(seed) * 1.12) * size,
      0.38 * size,
      seed,
      0.2,
      -0.14 * head,
      size,
    );
    const v = p.clone().addScaledVector(fw, 0.49 * (noise(seed + 4) - 0.5));
    v.y += 0.19 + 0.47 * age;
    fx.vapour(v, 1.55 * g, seed, age / 1.46, [0.27, 0.49, 0.61]);
    if (age < 0.36) spray(p, age / 0.36, fw, 1.29, HOAR, seed, 'spark', 9);
  } else {
    fx.ground.strike(p.x, p.z, 1.02, 0.585, g);
    if (age < 0.79) tongue(p, 1.71, 0.96, age / 0.79, e.order + 8, col, fw.clone().multiplyScalar(0.78));
    spray(p, age / 0.46, fw, 1.87, col, 31 + e.order, 'fire', 13);
    if (e.order % 2 === 0) fault(p, age, 1.04, col, e.order + 37);
  }
}

export { trialBreath };
