// Horde combat • jail-ult

import { groundY } from '../world/heights.ts';
import { pulseMark, seethe, trialPool } from './boss-effects.mjs';
import { CHAIN_HEAT, ironLine, VENOM_GLOW } from './chains.mjs';
import { cellSkill } from './execution.mjs';
import { fault } from './fracture.mjs';
import { bell, ease, ink, localSample, mixV, vector } from './geometry.mjs';
import { haulLinks, jailPoint, prisonKick, stringyBile, tornIron } from './jail-detail.mjs';
import { auraPoints, BILE, GOLD } from './oak-aura.mjs';
import { curve, debris, fx, halo, sheets, spray } from './oak-fx.mjs';
import { SLASH } from './oak-sheet.mjs';
import { sideOf } from './plume.mjs';
import paths from './sockets.json';
import { active, bossBook, noise, sat } from './stage.mjs';
import { trialSocket } from './timing.mjs';

// Mix the weighted joints from the two existing skin clips into one seekable performance.
// The hand follows its forearm throughout. All the additional turns are driven through the spine.

function prisonSnare(_a, _root, t, drill, _local, floor, hand, back, fw) {
  const phase = bell(t, 0.04, 0.48, 0.62, 0.89);
  shackleCharge(phase, back, t, fw);
  if (t < 0.48 || t > 2.43) return;
  const pull = ease((t - 1.03) / 0.69);
  const release = ease((t - 1.71) / 0.455);
  const unwind = 1 - release;
  const fan = drill
    ? drill.states
    : bossBook.F08.targets.map(([x, z]) => ({ x: x + (4.05 - x) * pull, y: 0, z: z * (1 - 0.43 * pull), hp: 1 }));
  const pin = floor(3.33, 1.29);
  if (t >= 0.87) {
    debris(pin, 1.86, t - 0.87, 86);
    pulseMark(pin, CHAIN_HEAT, 0xff4617, 1.47 * Math.exp(-8 * (t - 0.87)), 1.9);
  }
  for (let i = 0; i < fan.length; i++) {
    const target = fan[i];
    if (!target.hp) continue;
    const q = floor(target.x, target.z);
    const rise = ease((t - 0.78 - 0.026 * i) / 0.19);
    if (t < 1.03) seethe(q, ease((t - 0.48) / 0.49), 0.96, i + 22, CHAIN_HEAT);
    if (t < 0.78) continue;
    const breakAge = t - 1.715 - 0.011 * i;
    snapChain(breakAge, q, fw, i);
    if (unwind < 0.01) continue;
    const height = 1.17 * rise * (1 - ease(breakAge / 0.286));
    const top = q.clone().add(vector(0.43 * Math.cos(i + 6.94), height + target.y, 0.43 * Math.sin(i + 6.94)));
    const start = mixV(pin, hand, ease((t - 0.92) / 0.42));
    const tension = ease((t - 0.92 - 0.012 * i) / 0.182);
    const snapBack = ease(breakAge / 0.227);
    const path = (f) => {
      const p = mixV(start, top, f);
      const w = Math.sin(Math.PI * f);
      const tremor = Math.exp(-Math.max(0, t - 1.093) * 6.5) * tension * Math.sin(47 * (t - 1.093) - 6 * f + i * 0.61);
      const sag = 0.069 + 0.79 * (1 - tension) + 0.33 * snapBack;
      p.y = Math.max(groundY(p.x, p.z) + 0.092, p.y + w * (0.167 * tremor - sag + 0.49 * Math.sin(snapBack * Math.PI)));
      p.addScaledVector(sideOf(fw), w * (0.114 * tremor + 0.43 * Math.sin(i * 2.38) * snapBack));
      return p;
    };
    const reach = ease((t - 0.785 - 0.023 * i) / 0.143) * (1 - snapBack);
    ironSnare(reach, path, i, unwind, t, breakAge, height, q, target, top);
    linkSnap(t, q, fw, i, pull);
    snareTarget(drill, t, i, pull, floor, target);
  }
}

function snapChain(breakAge, q, fw, i) {
  if (breakAge >= 0) {
    const snap = q.clone().add(vector(0, 1.11, 0));
    tornIron(snap, fw, i, breakAge);
    if (breakAge < 0.23) spray(snap, breakAge / 0.23, fw, 1.33, GOLD, 67 + i, 'spark', 15);
  }
}

function linkSnap(t, q, fw, i, pull) {
  if (t > 1.02 && t < 1.75) {
    const dust = q.clone().addScaledVector(fw, 0.13 + 0.65 * noise(i));
    fx.dust(dust, 0.97, i + 31, 0.12 + 0.61 * pull, [0.32, 0.219, 0.141]);
    fx.ground.strike(q.x, q.z, 0.54, 0.56, 0.75);
  }
}

function shackleCharge(phase, back, t, fw) {
  if (phase > 0) {
    for (let j = 0; j < 3; j++) {
      const anchor = back(`Crate${j}`);
      const k = back(`Boil${j + 2}`);
      curve((f) => mixV(anchor, k, f), 0, 1, 4, 0.044, ink(CHAIN_HEAT, phase));
      halo(anchor, 0.74, CHAIN_HEAT, phase);
      if (t > 0.56) spray(anchor, (t - 0.56) / 0.32, fw, 1.65, GOLD, 13 + j, 'hot', 14);
    }
  }
}

function ironSnare(reach, path, i, unwind, t, breakAge, height, q, target, top) {
  if (reach > 0.035) {
    haulLinks(path, reach, i + 0.12, unwind);
    const heat = 0.19 + 0.91 * bell(t, 0.96, 1.074, 1.15, 1.56) + 0.61 * bell(breakAge, -0.09, 0, 0.04, 0.195);
    curve(path, 0, reach, 10, 0.029, ink(CHAIN_HEAT, heat * unwind), 0, 0.32);
    const flash = (t - 0.98 - 0.011 * i) / 0.225;
    if (flash > 0 && flash < 1) halo(path(flash), 0.29, GOLD, Math.sin(flash * Math.PI));
  }
  if (height > 0.08) {
    ironLine(
      (f) => {
        const a = f * 8.42 + i;
        return q.clone().add(vector(0.47 * Math.cos(a), target.y + height * (0.31 + f * 0.83), 0.47 * Math.sin(a)));
      },
      14,
      i,
      unwind,
    );
    fx.spark(top, 0.35, unwind * 0.98, CHAIN_HEAT);
  }
}

function snareTarget(drill, t, i, pull, floor, target) {
  if (drill && t > 1.03 && t < 2.28) {
    const track = drill.s.targets?.[i]?.moves.find((m) => m.kind === 'shackle' && m.time >= drill.prison.start);
    if (track) {
      const fade = 1 - ease((t - 1.65) / 0.63);
      for (let j = 0; j < 6; j++) {
        const f = pull - j * 0.135;
        if (f <= 0) continue;
        const b = floor(target.x + (f - pull) * track.distance, target.z + (f - pull) * track.side);
        fx.ground.strike(b.x, b.z, 0.285, 0.29, fade * (1 - 0.13 * j));
      }
    }
  }
}

function jailFinal(a, root, t, drill) {
  const { sweep, hammer, finish } = cellSkill;
  const local = localSample(a, root);
  const fw = vector(Math.sin(a.turn), 0, Math.cos(a.turn));
  const side = sideOf(fw);
  const floor = (x, z) => {
    const p = local(x, 0, z);
    p.y = groundY(p.x, p.z) + 0.044;
    return p;
  };
  const anchor = auraPoints(a, root);
  const hand = root.getObjectByName('Focus')?.getWorldPosition(vector()) || anchor('Drip1');
  const [x, , z] = trialSocket(paths.F08, 3, 'Focus', 0.475);
  const pit = floor(x, z);
  const age = t - finish;
  const solo = active.length === 1;
  prisonSnare(a, root, t, drill, local, floor, hand, anchor, fw);
  // Sweep the back of the hand sideways, then drive the knuckles into the floor.
  prisonSwing(sweep, hammer, finish, t, hand, pit, floor, x, z, local, fw, side);
  prisonSlam(t, age, anchor);
  if (age < 0 || age > 3.06) return;
  prisonKick(pit, age, fw, solo);
  if (age < 1.33) fault(pit, age, 3.41, CHAIN_HEAT, 63);
  stringyBile(local, pit, t);
  // Pressurised bile starts at the back and tears across the crater in dense strands.
  const poolAge = age - 0.42;
  prisonSpray(age, floor, x, z, local, finish, fw);
  if (age < 0.8) spray(pit, age / 0.8, fw, 4.55, VENOM_GLOW, 15, 'venom', 55);
  prisonPool(poolAge, fw, pit, floor, x, z);
}

export { jailFinal };

function prisonSwing(sweep, hammer, finish, t, hand, pit, floor, x, z, local, fw, side) {
  for (const [i, mark] of [sweep, hammer, finish].entries()) {
    const d = t - mark;
    const heavy = i === 2;
    const rad = [1.75, 2.41, 3.54][i];
    if (d < -0.69 || d > 1.17) continue;
    const charge = bell(d, -0.61, -0.19, -0.058, 0.036);
    swingCharge(charge, hand, heavy, pit, rad, floor, x, z, t);
    swingBlow(d, t, mark, local, i, heavy);
    if (d < 0) continue;
    prisonStrike(i, pit, local, sweep, heavy, d, rad, fw, side);
  }
}

function prisonStrike(i, pit, local, sweep, heavy, d, rad, fw, side) {
  const q = i ? pit : jailPoint(local, sweep);
  if (heavy && d < 0.19) {
    const power = (1 - d / 0.19) ** 3;
    halo(pit.clone().add(vector(0, 0.42, 0)), 2.21, [1, 0.83, 0.51], power * 1.91);
  }
  pulseMark(q, heavy ? GOLD : CHAIN_HEAT, 0xff480f, (heavy ? 3.18 : 1.6) * Math.exp(-d * 10), rad * 0.88);
  spray(q, d / 0.48, i ? fw : side.clone().negate(), rad * 1.56, CHAIN_HEAT, 77 + i, 'hot', heavy ? 52 : 24);
  if (i) {
    debris(q, rad, d, 42 + i, 0.2);
    fx.ground.strike(q.x, q.z, rad, 0.81, 1 - ease((d - 0.48) / 0.66));
    if (!heavy) fault(q, d, rad * 0.81, CHAIN_HEAT, 34);
  }
}

function swingCharge(charge, hand, heavy, pit, rad, floor, x, z, t) {
  if (charge > 0) {
    halo(hand, heavy ? 2.16 : 1.15, CHAIN_HEAT, charge);
    if (heavy) {
      seethe(pit, charge, rad, 37, CHAIN_HEAT);
      pulseMark(hand, CHAIN_HEAT, 0xff330b, charge, 1.78);
      for (let j = 0; j < 17; j++) {
        const a = j * 2.399;
        const r = rad * (0.46 + 0.51 * noise(j + 1));
        const q = floor(x + Math.cos(a) * r, z + Math.sin(a) * r);
        fx.props.basalt.push(
          q.x,
          q.y + charge * noise(j + 51) * 1.47,
          q.z,
          0.27 * charge,
          0.46 * charge,
          0.24 * charge,
          j,
          t * 4,
          j,
          0.36,
        );
      }
    }
  }
}

function swingBlow(d, t, mark, local, i, heavy) {
  if (d > -0.115 && d < 0.111) {
    const end = Math.min(t, mark);
    const begin = Math.max(mark - 0.136, t - 0.154);
    const decay = ease(d / 0.111);
    const line = (f) => jailPoint(local, begin + (end - begin) * f);
    sheets.plume(SLASH, 4 + i, decay, ink(CHAIN_HEAT, 1.14), 15, line, (f) => (0.3 + f) * (heavy ? 1.64 : 0.98));
  }
}

function prisonSlam(t, age, anchor) {
  if (t > 3.41 && age < 0.42) {
    const ready = bell(age, -0.78, -0.23, 0.015, 0.33);
    for (let j = 0; j < 6; j++) {
      const p = anchor(`Boil${j}`);
      halo(p, 0.78, VENOM_GLOW, ready);
      fx.props.gob.push(p.x, p.y - 0.23, p.z, 0.44 * ready, 0.64 * ready, 0.43 * ready, j, t, j, 0.94);
    }
  }
}

function prisonSpray(age, floor, x, z, local, finish, fw) {
  if (age < 0.97) {
    for (let j = 0; j < 6; j++) {
      const angle = 2.399 * j + 0.36 * noise(j + 29);
      const radius = 1.28 + 1.32 * noise(9 + j);
      const dest = floor(x + Math.sin(angle) * radius, z + Math.cos(angle) * radius);
      const flight = 0.42 + 0.089 * noise(j + 61);
      const end = 0.27 + 0.135 * noise(j + 74);
      const line = (f) => {
        const when = Math.min(end, Math.max(0, age - f * flight));
        const origin = jailPoint(local, finish + when, j);
        const v = mixV(origin, dest, f);
        v.y += 4 * f * (1 - f) * (1.21 + 0.98 * noise(34 + j));
        return v;
      };
      const lo = sat((age - end) / flight);
      const hi = sat(age / flight);
      if (hi > lo) {
        curve(line, lo, hi, 13, 0.119, ink(VENOM_GLOW, 0.68), 0, 0.37);
        for (let i = 0; i < 5; i++) {
          const v = line(lo + (hi - lo) * noise(i * 9 + j));
          fx.drop(v, 0.126 * noise(i + 77) + 0.037, 0.35, BILE);
        }
        halo(line(hi), 0.65, VENOM_GLOW, 0.75);
      }
      if (age > flight) spray(dest, (age - flight) / 0.433, fw, 1.58, VENOM_GLOW, j + 45, 'venom', 14);
    }
  }
}

function prisonPool(poolAge, fw, pit, floor, x, z) {
  if (poolAge >= 0) {
    const fade = 1 - ease((poolAge - 1.79) / 0.61);
    trialPool({ fw, hue: VENOM_GLOW, hex: 0xaaff33 }, pit, { order: 2, r: 3.02 }, poolAge);
    for (let j = 0; j < 8; j++) {
      const u = (poolAge - 0.035 * j) * 1.51;
      if (u < 0 || fade <= 0) continue;
      const k = u % 1;
      const a = j * 2.399;
      const r = 0.49 + 1.86 * noise(j + 17);
      const b = floor(x + Math.sin(a) * r, z + Math.cos(a) * r);
      const size = (0.17 + 0.25 * noise(j + 56)) * fade * bell(k, 0, 0.65, 0.74, 0.79);
      fx.props.gob.push(b.x, b.y - 0.019, b.z, size, size * 0.79, size, j, 0, 0, 0.87);
      if (k > 0.75) spray(b, (k - 0.75) * 4, fw, 0.48, VENOM_GLOW, j + 9, 'venom', 4);
    }
  }
}
