// What the widow awake does to the world: three red lines, wings that close like jaws, the two waves behind her flight,
// threads that snap, and the curtain of blood that turns out to be her wings.
import { HUNT, REND } from '../data/calamity-crimson.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import { BLOOD_MIST, batFlight, bloodCrown, bloodSpray, mist, ROSE, shards, thorns } from './blood-kit.ts';
import type { Brood } from './brood.ts';
import { crag, from, stirred, unit } from './crags.ts';
import { brokeAt, type OmenShow, spent, TAU } from './show-kit.ts';

/** One stab: a line that is there at once and thins away. */
export const thrustShow: OmenShow = (s, o, a) => {
  const [ahead = 18, up = 6, right = 0] = o.path;
  const left = 1 - a / 0.3;
  // on along the blade, from her hand to where it meets the ground
  const slope = Math.max(0.35, (13 - up) / Math.max(4, ahead - 6));
  const far = Math.min(o.size + 5, ahead + (up - 0.8) / slope);
  if (left > 0) {
    camShake(0.014 * left);
    const point = (k: number, off: number, h: number): number[] => {
      const [x, z] = from(o, 6 + (far - 6) * k, right + off);
      return [x, o.y + 0.8 + (far - 6) * slope * (1 - k) + h, z];
    };
    s.sang.strand(point(0, 0, 0), point(1, 0, 0), 4.6 * left, o.seed, 2 * left);
    s.sang.strand(point(0.3, 0, 0), point(1, 0, 0), 7 * left, o.seed + 1, 0.3);
    for (let i = 0; i < 9; i++) {
      const j = o.seed + i * 3;
      const at = 0.65 * dice(j, 1);
      const [off, h] = [(dice(j, 2) - 0.5) * 3, (dice(j, 3) - 0.5) * 3];
      s.sang.strand(point(at, off, h), point(at + 0.25 + 0.2 * dice(j, 4), off, h), 1.1 * left, j, 0.8 * left);
    }
  }
  const [x, z] = from(o, far * 0.9, right);
  bloodSpray(s, [x, groundY(x, z) + 1.2, z], a, 20, 15, 0.8, o.seed, o.yaw);
  for (let i = 0; i < 6; i++) {
    const [px, pz] = from(o, 5 + i * 3.2, 0);
    s.dust(px, groundY(px, pz) + 0.4, pz, 1 + a * 3, o.seed + i, 0.25 + a * 0.9, BLOOD_MIST);
  }
};
export const woundsShow: OmenShow = (s, o, a) => {
  camShake(0.03 * Math.exp(-a * 9));
  for (let i = 0; i * 2 < o.path.length; i++) {
    const [x, z] = [o.path[i * 2], o.path[i * 2 + 1]];
    const b = a - 0.05 * dice(o.seed + i, 3);
    thorns(s, x, z, b, { r: 0.7, n: 5, long: 4, stands: 0.2, lean: 0.8 }, o.seed + i * 37);
    bloodSpray(s, [x, groundY(x, z) + 1.4, z], b, 8, 8, 0.6, o.seed + i * 13);
  }
};
/** The way of the claws at each wing's tip, from the side to the front. */
export const clapShow: OmenShow = (s, o, a) => {
  camShake(0.05 * Math.exp(-a * 9));
  // where the claws went the ground stands up in crystal, all of it leaning the way they closed
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    const u = (i >> 1) / 10;
    const w = 1.45 * (1 - u);
    const r = o.size * (0.86 - 0.1 * dice(o.seed + i, 1));
    const [x, z] = from(o, r * Math.cos(w), side * r * Math.sin(w));
    const own = { turn: o.yaw - side * (Math.PI / 2 - w), lean: 0.95, long: 3 + 3.4 * u, slim: 0.75, stands: 0.34 };
    crag(s, x, z, a + 0.09 * (1 - u), { ...own, pieces: 3, red: true }, o.seed + i * 41);
    if (i % 4 < 2) bloodSpray(s, [x, groundY(x, z) + 1, z], a + 0.09 * (1 - u), 7, 11, 0.6, o.seed + i * 5, own.turn);
  }
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1;
    const w = 1.4 * (1 - (i >> 1) / 8);
    const [x, z] = from(o, o.size * 0.8 * Math.cos(w), side * o.size * 0.8 * Math.sin(w));
    const b = a - 0.02 * (i >> 1) + 0.1;
    s.dust(
      x,
      groundY(x, z) + 0.6 + b,
      z,
      1.6 + b * 3,
      o.seed + i,
      0.08 + b * 0.8,
      i % 3 ? [0.25, 0.19, 0.13] : BLOOD_MIST,
    );
    if (i % 4 < 2) s.hurl(x, z, 0.4, b, 2, 9, 1.2, o.seed + i * 7);
  }
  // they are pressed together until something has to give
  const [x, z] = from(o, REND.heap, 0);
  if (a < 0.45) thorns(s, x, z, a - 0.12, { r: 2.6, n: 9, long: 3.4, stands: 0.32, lean: -0.5 }, o.seed);
};
export const gustShow: OmenShow = (s, o, a) => {
  camShake(0.075 * Math.exp(-a * 6));
  stirred(s, o.x, o.z, a, 5, 18, o.seed);
  thorns(s, o.x, o.z, a, { r: o.size * 0.7, n: 20, long: 8.5, stands: 0.2, lean: 0.95 }, o.seed);
  bloodCrown(s, o.x, o.z, a, 2.4, 11, o.seed, 6);
  bloodCrown(s, o.x, o.z, a - 0.05, o.size * 0.7, 6, o.seed + 4, 7);
  for (const h of [2, 5]) shards(s, [o.x, o.y + h, o.z], a, 16, 15, 2.6, o.seed + h);
  bloodSpray(s, [o.x, o.y + 3, o.z], a, 34, 17, 0.95, o.seed);
  mist(s, [o.x, o.y + 1.5, o.z], a, 18, o.size * 1.4, 2.8, o.seed);
  s.sang.spill(o.x, o.z, o.size * 0.9, o.seed, a / 6);
  if (a < 0.25) s.air.glow(o.x, o.y + 4, o.z, 8, ROSE, 0.9 * (1 - a / 0.25));
};
/** She has gone by: the ground opens along her line and the blood of it stands up on both sides. */
export const swoopShow: OmenShow = (s, o, a) => {
  const ran = HUNT.to - HUNT.from;
  const t = a + 0.24;
  const cut = brokeAt(o, a);
  if (cut >= 0) return;
  const [x, z] = from(o, HUNT.long * 0.5, 0);
  const wall = { x, z, yaw: o.yaw, rz: HUNT.long * 0.52, age: t, rise: 0.17, run: ran, seed: o.seed };
  s.sang.blood.curtain({ ...wall, rx: 3, high: 13, out: 8, hang: 0.62, fall: 0.55 });
  s.sang.blood.curtain({ ...wall, rx: 2.2, high: 7, out: 5, hang: 0.4, fall: 0.5, seed: o.seed + 7 });
  for (let i = 0; i < 15; i++) {
    const u = (i + 0.5) / 15;
    const b = t - ran * u;
    if (b <= 0) continue;
    const [px, pz] = from(o, HUNT.long * u, 0);
    if (b < 0.2) camShake(0.02);
    s.hurl(px, pz, 0.8, b, 3, 9, 1.3, o.seed + i * 19);
    bloodSpray(s, [px, groundY(px, pz) + 0.6, pz], b, 7, 10, 0.7, o.seed + i * 23, o.yaw);
    if (i % 3 === 1) s.sang.spill(px, pz, 4.6, o.seed + i, b / 6);
  }
};
export const surgeShow: OmenShow = (s, o, a) => {
  const b = a - HUNT.falls;
  if (b <= 0) return;
  camShake(0.05 * Math.exp(-b * 6));
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const [x, z] = from(o, HUNT.long * ((i >> 1) + 0.6) * 0.14, side * 7);
    bloodSpray(s, [x, groundY(x, z) + 0.4, z], b, 9, 11, 0.8, o.seed + i * 11, o.yaw + (side * -Math.PI) / 2);
    if (i % 4 < 2) thorns(s, x, z, b - 0.04, { r: 2.8, n: 5, long: 4.2, stands: 0.35, lean: 0.8 }, o.seed + i * 29);
    s.dust(x, groundY(x, z) + 0.8 + b, z, 2 + b * 4, o.seed + i, 0.12 + b * 0.8, BLOOD_MIST);
  }
  const [x, z] = from(o, HUNT.long * 0.5, 0);
  const life = { age: b, rise: 0.08, hang: 0.05, fall: 0.45, run: 0, seed: o.seed + 3 };
  s.sang.blood.curtain({ x, z, yaw: o.yaw, rx: 7, rz: HUNT.long * 0.5, high: 4.5, out: 5, ...life });
};
export const drinkShow: OmenShow = (s, o, a) => {
  if (a < 0.4) mist(s, [o.x, o.y + 6, o.z], a, 8, 4, 1.4, o.seed);
};
/** Every thread breaks, and what it hung on bursts. */
export const snapShow: OmenShow = (s, o, a) => {
  camShake(0.055 * Math.exp(-a * 8));
  for (let i = 0; i * 2 < o.path.length; i++) {
    const [x, z] = [o.path[i * 2], o.path[i * 2 + 1]];
    const j = o.seed + i * 31;
    const y = groundY(x, z);
    bloodCrown(s, x, z, a, 0.8, 5, j, 2);
    shards(s, [x, y + 1.5, z], a, 6, 9, 1.5, j);
    bloodSpray(s, [x, y + 1.5, z], a, 9, 10, 0.7, j);
    s.sang.spill(x, z, 1.9, j, a / 5);
    if (a < 0.16) s.air.glow(x, y + 1.6, z, 2.4, ROSE, 0.8 * (1 - a / 0.16));
  }
};
/** Height of the umbrella's rim over her, how wide the curtain hangs, and when its last thread is down. */
const [RIM, WIDE, CLOSED, FLUNG] = [18.6, 7, 1.35, 2.98] as const;
/** The curtain off the umbrella's rim; it closes on her, and is thrown aside. */
export const reddenShow: OmenShow = (s, o, a) => {
  if (brokeAt(o, a) >= 0) return;
  const out = unit((a - FLUNG) / 0.4);
  const near = 1 - 0.3 * unit((a - 1.6) / 1.2);
  const fell = unit((a - 0.35) / 0.75) ** 1.6;
  s.sang.veil.put(
    o.x,
    o.y - 0.2,
    o.z,
    WIDE * near + 13 * spent(out),
    RIM + 11 * spent(unit((a - 2.1) / 0.3)) + 2 * out,
    fell,
    out,
  );
  if (fell >= 1 && out < 1)
    for (let i = 0; i < 12; i++) {
      const turn = (i / 12) * TAU;
      const own = a * 1.6 + dice(o.seed + i, 5);
      const at = [o.x + Math.sin(turn) * WIDE * near, o.y + 0.2, o.z + Math.cos(turn) * WIDE * near] as const;
      bloodSpray(s, at, own % 1, 3, 3.6, 0.4, o.seed + i * 9 + Math.floor(own), turn);
    }
  s.sang.spill(o.x, o.z, 8.5 * unit((a - 0.6) / 1.4) + 0.1, o.seed, 0.13 + 0.5 * unit((a - CLOSED) / 6));
  if (a > CLOSED && a < FLUNG) camShake(0.012 * ((a - CLOSED) / 1.6) ** 2);
  // the umbrella goes to pieces over her
  shards(s, [o.x, o.y + 17, o.z], a - 2.15, 34, 9, 2.4, o.seed);
};
export const unfurlShow: OmenShow = (s, o, a) => {
  camShake(0.08 * Math.exp(-a * 5));
  bloodCrown(s, o.x, o.z, a, 4, 13, o.seed, 9);
  bloodCrown(s, o.x, o.z, a - 0.06, 7, 7, o.seed + 5, 10);
  for (const h of [5, 11]) {
    bloodSpray(s, [o.x, o.y + h, o.z], a, 34, 19, 1.05, o.seed + h * 7);
    shards(s, [o.x, o.y + h, o.z], a, 16, 16, 2.4, o.seed + h * 3);
  }
  stirred(s, o.x, o.z, a, 6, 16, o.seed);
  mist(s, [o.x, o.y + 5, o.z], a, 24, 13, 3.6, o.seed);
  for (let i = 0; i < 70; i++) {
    const j = o.seed + i * 5;
    const [turn, far] = [dice(j, 1) * TAU, 16 + 14 * dice(j, 2)];
    const u = (a - 0.1 * dice(j, 3)) / (1.1 + 0.5 * dice(j, 4));
    if (u <= 0 || u >= 1) continue;
    const to = [o.x + Math.sin(turn) * far, o.y + 14 + 20 * dice(j, 5), o.z + Math.cos(turn) * far] as const;
    batFlight(s, [o.x, o.y + 10, o.z], to, u, 4, 2.2, j, unit((1 - u) * 3));
  }
  if (a < 0.3) s.air.glow(o.x, o.y + 11, o.z, 12, ROSE, 1.1 * (1 - a / 0.3));
};
/** Blood runs from b to the blade at a; it hangs through, and beads of it hurry along. */
export function threadOf(
  s: Brood,
  a: readonly number[],
  b: readonly number[],
  pull: number,
  seed: number,
  now: number,
): void {
  const sag = 2.4 * (1 - pull);
  const at = (u: number): [number, number, number] => [
    b[0] + (a[0] - b[0]) * u,
    b[1] + (a[1] - b[1]) * u - sag * 4 * u * (1 - u) + 0.25 * Math.sin(u * 14 + now * 11 + seed),
    b[2] + (a[2] - b[2]) * u,
  ];
  const n = 7;
  for (let k = 0; k < n; k++) s.sang.strand(at(k / n), at((k + 1) / n), 1 + 0.6 * pull, seed, 0.2 + 0.5 * pull);
  for (let k = 0; k < 4; k++) {
    const u = (now * 1.7 + k / 4 + seed * 0.13) % 1;
    s.sang.blood.gob(...at(u), a[0] - b[0], a[1] - b[1], a[2] - b[2], 0.55, 1);
  }
}
/** Drops off the hem of one who hangs in the air. */
export function drip(s: Brood, x: number, y: number, z: number, now: number, seed: number): void {
  for (let i = 0; i < 7; i++) {
    const own = now * 1.1 + dice(seed + i, 1);
    const k = seed + i * 7 + Math.floor(own) * 31;
    const u = own % 1;
    const [turn, r] = [dice(k, 2) * TAU, 1.2 + 2.6 * dice(k, 3)];
    const [px, pz] = [x + Math.sin(turn) * r, z + Math.cos(turn) * r];
    const floor = groundY(px, pz);
    const h = y + 1.2 - floor - 9 * Math.max(0, u - 0.35) ** 2 * 4;
    if (h > 0) s.sang.blood.gob(px, floor + h, pz, 0, u > 0.35 ? -9 : 0, 0, 0.3 * unit(u * 4), 0.9);
    else s.sang.spill(px, pz, 0.7, k, 0.15 + (u - 0.6));
  }
}
