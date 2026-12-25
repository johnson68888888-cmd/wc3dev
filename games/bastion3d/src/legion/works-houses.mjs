// What lives about the neutral houses: hearths and chimneys, ore that glows, resin that steams, the sunken court's
// slow light. Points are metres in the house's own frame, before its turn; `a` is 1 at a house that is held, less at
// one that waits.
import { dice } from '../fx/dice.ts';
import { emit, glow, halo, light, lodLevel, loop, puff, thread } from './works-air.mjs';
import {
  amber,
  breath,
  chimney,
  creep,
  dust,
  ember,
  few,
  fire,
  gem,
  ghost,
  gold,
  lamp,
  moss,
  motes,
  ore,
  pearl,
  run,
  sea,
  spray,
  steam,
} from './works-hearth.mjs';

const SEAMS = [
  [-0.21, 5.1, 1.05],
  [-2.95, 3.38, 1.5],
  [2.66, 2.46, 1.72],
  [0.76, 5.34, -0.5],
];
const GEMS = [
  [-2.6, 4.2, 1.3],
  [-3.65, 2.6, -0.67],
  [-3.3, 1.8, -2],
  [3.7, 1, -0.9],
  [2.95, 2.15, -0.3],
  [-1.28, 5.4, 0.85],
];
const LAMPS = [
  [4.71, 4, -1.05],
  [2.21, 4.75, -2.85],
  [-1.07, 4.95, -3.15],
  [-4.13, 3.65, -0.25],
];
const WINDOWS = [
  [-1.56, 8.52, -3.2],
  [-5.3, 7.98, -4.4],
  [-4.79, 7.63, -3.8],
  [-7.75, 1.15, -3.56],
  [-7.6, 1.09, -1.68],
];
const STONES = [
  [-4.5, 2.05, -0.4],
  [4.45, 2.05, -0.4],
  [-2.56, 1.8, 3.42],
  [2.48, 1.84, 3.42],
];
const SCROLL = [
  [0, 0.6, 4.1],
  [0.1, 2.2, 2.6],
  [-0.42, 3.71, 1.3],
  [0.35, 4.9, 1],
  [-0.4, 5.88, 0.85],
  [0, 7, 0.5],
];
const VEINS = [
  [-0.32, 2.27, 0.65],
  [0.88, 1.02, 0.88],
  [-0.87, 0.81, 0.63],
];

const lines = {
  'iron-mine'(t, a) {
    for (const [k, p] of SEAMS.entries()) {
      const on = a * breath(t * 1.3 + k * 1.9);
      halo(...p, ore, 1.9, on * 0.75);
      const u = loop(t * 0.33 + k * 0.27);
      glow(p[0], p[1] - u * u * 1.6, p[2] + u * 0.7, ember, 0.09, a * (1 - u) * 1.8);
    }
    halo(-0.4, 1, 1.2, ember, 2.8, a * 0.18);
    creep(-0.4, 0, 1.4, 1.6, 2.6, t, dust, a);
    light(-0.4, 1.4, 2, ember, 1.1 * a, 6);
  },
  'gem-mine'(t, a) {
    for (const [k, p] of GEMS.entries()) {
      const on = a * breath(t * 1.1 + k * 2.2);
      halo(...p, gem, 1.7, on * 0.5);
      const flash = Math.max(0, Math.sin(t * 0.9 + k * 1.3)) ** 14;
      glow(...p, gem, 0.5, a * flash * 2.2, 2);
      glow(p[0], p[1], p[2], gem, 0.16, on);
      const u = loop(t * 0.3 + k * 0.31);
      thread(p[0], p[1] + u * 1.1, p[2], 0.1, 1.2, 0, 0.26, gem, a * 0.5 * Math.sin(Math.PI * u), k);
    }
    motes(0, 1, 0.5, 3.8, 5, 14, t, gem, a);
    light(-2.4, 4.2, 2, gem, 1.1 * a, 6);
  },
  'mercenary-hall'(t, a) {
    chimney(-1.81, 5.6, -2.67, t, a, 0.9);
    chimney(-1.88, 5.6, 2.8, t, a, 0.75, 4);
    chimney(3.23, 5.8, 2.6, t, a, 0.75, 9);
    // the smith at work behind the great door: a blow, and what flies from it
    const beat = loop(t * 0.7);
    const hit = Math.exp(-beat * 7) * a;
    halo(0.92, 0.7, 3.1, ember, 2.4, 0.42 * hit);
    fire(-1.9, 0.1, 4.1, 0.6, t, a, 2);
    fire(3.9, 0.1, 4.1, 0.6, t, a, 6);
    for (let i = 0; i < few(14) && beat < 0.6; i++) {
      const u = beat / 0.6;
      const side = (dice(i, 61) - 0.5) * 3.2 * u;
      glow(0.92 + side, 0.9 + (1 + 1.4 * dice(i, 62)) * u - 2.1 * u * u, 3 + 1.5 * u, gold, 0.09, a * (1 - u) * 2, 1.6);
    }
    halo(1.2, 5.35, 3.05, gold, 1, 0.3 * a * breath(t));
    light(0.92, 1.4, 4, ember, (0.8 + 1.2 * hit) * a, 6);
  },
  'lost-fort'(t, a) {
    fire(2.55, 6.7, 4.03, 0.85, t, a);
    fire(3.38, 7.85, -3.57, 0.85, t, a, 5);
    creep(3.9, 0, -0.18, 3, 1.4, t, dust, 0.8 * a);
  },
  'resin-works'(t, a) {
    chimney(1.46, 8.2, -2.42, t, a);
    halo(-3.6, 4.6, 0.8, amber, 3.4, a * (0.22 + 0.14 * breath(t * 1.7)));
    for (let i = 0; i < few(8); i++) {
      const u = loop(t * 0.33 + i / 8);
      puff(-2.6 + 0.5 * u, 8.1 + 1.5 * u, 0.2 + 0.3 * Math.sin(i), steam, (0.8 + 1.7 * u) * a, i, u);
    }
    halo(-0.1, 1.15, 3.4, amber, 1.5, a * 0.55);
    motes(-0.1, 1, 3.4, 0.8, 1.6, 6, t, amber, a);
    light(-1.5, 2, 3.4, amber, 1.1 * a, 5);
  },
  'warden-lodge'(t, a) {
    fire(-0.79, 3.8, 2.95, 0.5, t, a);
    fire(4.32, 2.8, 2.7, 0.5, t, a, 7);
    motes(0, 0.5, 3.5, 5.5, 2.6, 18, t, moss, a);
  },
  'forest-depot'(t, a) {
    chimney(0.74, 6, -1.84, t, a);
    halo(0.68, 2.28, -3.6, lamp, 1.5, a * 0.6);
    const swing = 0.12 * Math.sin(t * 1.4);
    glow(1.58 + swing, 2.46, 3.15, lamp, 0.24, a * 1.8);
    halo(1.58 + swing, 2.46, 3.15, lamp, 1.9, a * 0.6);
    light(1.58, 2.4, 3.4, lamp, 1.1 * a, 4.5);
    motes(1, 0.4, 2.5, 5, 2.4, 12, t, moss, a);
  },
  'court-palace'(t, a) {
    // the drowned windows answer one another from tower to tower
    for (const [k, p] of WINDOWS.entries()) halo(...p, sea, 2.3, a * 0.42 * breath(t * 0.9 - k * 1.2));
    halo(-0.15, 7.96, -1.7, gold, 1.7, a * 0.4 * breath(t * 1.1));
    for (let i = 0; i < 3; i++) {
      const u = loop(t * 0.5 + i / 3);
      thread(0.1 * i - 0.2, 8.6 + u * 1.6, -1.8, 0, 1.6, 0, 0.36, sea, 0.6 * a * Math.sin(Math.PI * u), i);
    }
    // sea mist comes down the great stair
    for (let i = 0; i < few(10); i++) {
      const u = loop(t * 0.09 + i / 10);
      puff((dice(i, 91) - 0.5) * 3.4, 3.2 * (1 - u) + 0.5, 2.6 + 4.6 * u, spray, (1.7 + 1.8 * u) * a, i, u, 0.55);
    }
    motes(0, 1, 3, 6.5, 7.5, 20, t, sea, a);
    light(-0.5, 5, 3.5, sea, 1.3 * a, 9);
  },
  'court-spring'(t, a) {
    for (const [k, p] of STONES.entries()) {
      halo(...p, sea, 1.1, a * 0.6 * breath(t * 1.4 + k * 1.6));
      glow(...p, sea, 0.24, a * 1.4, 1.6);
    }
    halo(0, 7.15, -3.4, pearl, 2.2, a * 0.4 * breath(t));
    motes(0, 1.2, 0, 4, 5.5, 18, t, pearl, a);
    light(0, 2.4, 3, sea, 1.2 * a, 7);
  },
  'court-temple'(t, a) {
    for (const [k, p] of LAMPS.entries()) {
      halo(...p, sea, 1.2, a * 0.6 * breath(t * 1.6 + k));
      glow(...p, sea, 0.24, a * 1.6, 1.7);
    }
    // light climbs the ribs of the pearl and goes out at its crown
    for (let k = -2; k <= 2; k++) {
      const u = loop(t * 0.2 + dice(k + 2, 71));
      const lift = Math.sin((u * Math.PI) / 2);
      const [x, z] = [k * 1.25 * Math.cos((u * Math.PI) / 2), -1.7 - 1.5 * (1 - u)];
      glow(x, 5.4 + 3.4 * lift, z, pearl, 0.26, a * 1.5 * Math.sin(Math.PI * u), 1.8);
      halo(x, 5.4 + 3.4 * lift, z, sea, 1.6, a * 0.42 * Math.sin(Math.PI * u));
    }
    halo(0.07, 7.4, -2.6, pearl, 5, a * (0.1 + 0.08 * breath(t * 0.8)));
    creep(0.6, 0, -3, 4.5, -3, t, spray, a);
    motes(0.3, 0.6, -3.2, 4.6, 5.5, 16, t, sea, a);
    light(0.6, 2.8, -4.2, sea, 1.2 * a, 6);
  },
  'court-vault'(t, a) {
    // the compass on the lock: a needle of light goes round, its stone answers when it passes north
    const turn = t * 0.8;
    const c = [0, 2.59, -4.3];
    for (let i = 0; i < 7; i++) {
      const w = turn - i * 0.09;
      const on = a * (1 - i / 7);
      glow(c[0] + Math.sin(w) * 1.5, c[1] + Math.cos(w) * 1.5, c[2], gold, 0.24, on * 1.4);
    }
    halo(...c, sea, 1.8, a * (0.4 + 0.6 * Math.max(0, Math.cos(turn)) ** 8));
    for (const s of [-1, 1]) halo(s * 1.51, 6, -2.4, sea, 2.8, a * 0.36 * breath(t * 0.9 + s));
    glow(0, 7.95, -0.55, gold, 0.3, a * breath(t * 1.4), 1.8);
    creep(0, 0, -4.4, 4, -2.8, t, spray, a);
    motes(0, 0.5, -4.6, 3.6, 4.5, 12, t, gold, 0.8 * a);
    light(0, 2.6, -5.2, sea, 1.1 * a, 5.5);
  },
  'court-stele'(t, a) {
    run(SCROLL, t * 0.16, sea, a, lodLevel ? 3 : 6);
    halo(-0.4, 5.88, 0.85, sea, 1.9, a * 0.42 * breath(t * 1.2));
    halo(0, 3.27, 4.1, [1.2, 0.06, 0.08], 1.7, a * 0.4 * breath(t * 1.2 + 2));
    creep(0, 0, 1.6, 3, 2.4, t, spray, a);
    motes(0, 0.5, 1.6, 2.4, 6.5, 14, t, sea, a);
    light(0, 3, 3, sea, a, 5.5);
  },
  tower(t, a) {
    fire(-0.35, 3.15, 0.35, 0.42, t, a);
  },
  mine(t, a) {
    for (const [k, p] of VEINS.entries()) {
      const flash = Math.max(0, Math.sin(t * 1.1 + k * 2.1)) ** 12;
      glow(...p, gold, 0.34, a * flash * 2, 1.8);
      halo(...p, gold, 0.9, a * 0.24 * breath(t + k));
    }
    halo(-0.1, 0.8, 0.7, lamp, 1.3, a * 0.24);
    light(-0.1, 0.9, 1.2, lamp, 0.8 * a, 3);
  },
  lumber(t, a) {
    halo(0, 0.95, 1.2, lamp, 1, a * 0.5 * breath(t * 2.1));
    glow(0, 1.1, 1.3, lamp, 0.13, a * 1.6);
    motes(0, 0.4, 1.2, 2, 1.2, 7, t, lamp, 0.6 * a);
  },
  trap(t, a) {
    // grit runs out of the net whenever the ropes give
    for (let i = 0; i < few(7); i++) {
      const u = loop(t * 0.45 + dice(i, 81));
      const x = (dice(i, 82) - 0.5) * 0.7;
      puff(x, 1.2 - u * 1.1, 0.35, dust, 0.18 + 0.4 * u * a, i, u);
    }
  },
  wreck(t, a) {
    creep(0, -0.1, -0.2, 3.2, 1, t, spray, 0.6 * a);
    motes(0, 0.3, 0, 1.8, 1.8, 9, t, ghost, a);
    const flash = Math.max(0, Math.sin(t * 1.3)) ** 10;
    glow(1.81, 0.85, -0.35, gold, 0.3, a * flash * 2, 1.8);
  },
};
export const hasAir = (key) => Object.hasOwn(lines, key);
export function houseAir(root, key, t, a) {
  emit(root, null, lines[key], t, a);
}
