// How the widow comes out of her court: a flood of blood breaks from its doors and goes down the stairs, bats pour off
// every spire, wheel once round the palace and become her in the air; and where she passes, roses of crystal open.
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { BLOOD_MIST, batAlong, batFlight, bloodCrown, bloodSpray, petalStorm, shards } from './blood-kit.ts';
import type { Point } from './blood-solids.ts';
import type { Brood } from './brood.ts';
import { unit } from './crags.ts';
import { floorY } from './lens.ts';
import { NEST, nestFloor, nestSpot } from './nest.ts';
import { spent, TAU } from './show-kit.ts';
import { FORMS } from './widow.ts';

const smooth = (u: number): number => unit(u) ** 2 * (3 - 2 * unit(u));
/**
 * Seconds of her birth: the flood is at the foot of the stairs, her umbrella is thrown open, the roses go to pieces.
 */
const [FOOT, OPENS, WITHERS] = [1.15, 4.95, 5.75] as const;
const ground = (x: number, z: number): number => floorY(x, z) + nestFloor(x, z);

/** `t`: seconds of her birth; `body`: the middle of her, wherever she hangs. */
export function birthShow(s: Brood, t: number, body: Point): void {
  flood(s, t);
  swarm(s, t, body);
  const formed = t - FORMS;
  if (formed > 0) {
    shards(s, body, formed, 22, 11, 1.8, 41);
    bloodSpray(s, body, formed, 30, 13, 0.8, 57);
  }
  garden(s, t);
  const b = t - OPENS;
  if (b <= 0) return;
  camShake(0.05 * Math.exp(-b * 6));
  const [x, z] = nestSpot(34, 0);
  const y = floorY(x, z);
  bloodCrown(s, x, z, b, 3.4, 8, 71, 8);
  bloodSpray(s, [x, y + 13, z], b, 34, 15, 0.8, 73);
  for (let i = 0; i < 70; i++) {
    const j = 900 + i * 3;
    const u = (b - 0.12 * dice(j, 1)) / (0.9 + 0.5 * dice(j, 2));
    if (u <= 0 || u >= 1) continue;
    const [turn, far] = [dice(j, 3) * TAU, 18 + 16 * dice(j, 4)];
    const to = [x + Math.sin(turn) * far, y + 12 + 20 * dice(j, 5), z + Math.cos(turn) * far] as const;
    batFlight(s, [x, y + 14, z], to, u, 4, 2.1, j, unit((1 - u) * 3));
  }
}
/** A wave of it down the stairs, and up again where it strikes the ground. */
function flood(s: Brood, t: number): void {
  if (t > 3.4) return;
  if (t < 1.4) camShake(0.028 * (1 - t / 1.4));
  for (let i = 0; i < 190; i++) {
    const j = i * 7;
    const own = t - 0.9 * dice(j, 1) ** 1.6;
    if (own <= 0) continue;
    const v = 13 + 8 * dice(j, 2);
    const ahead = 12.5 + v * own;
    const side = (dice(j, 3) - 0.5) * (6.5 + 0.35 * v * own);
    if (ahead > 41 || own > 2.1) continue;
    const [x, z] = nestSpot(ahead, side);
    // it leaps from step to step
    const leap = Math.abs(Math.sin(own * (6 + 4 * dice(j, 4)) + i)) * (1.3 + 1.5 * dice(j, 5)) * Math.exp(-own * 0.7);
    const size = (1 + 1.5 * dice(j, 6)) * unit(own * 6) * unit((2.1 - own) * 2);
    s.sang.blood.gob(x, ground(x, z) + 0.3 + leap, z, ...along(4), size, 0.95);
  }
  // the front of it, one crest behind the other
  for (let i = 0; i < 7; i++) {
    const own = t - 0.16 * i;
    const ahead = 13 + 17 * own;
    if (own <= 0 || ahead > 40) continue;
    const [x, z] = nestSpot(ahead, 0);
    const life = { age: 0.1 + 0.02 * i, rise: 0.09, hang: 0.5, fall: 0.5, run: 0 };
    const crest = {
      yaw: NEST.yaw,
      rx: 3 + 0.16 * (ahead - 13),
      rz: 1.4,
      high: (4.6 - 0.35 * i) * unit((40 - ahead) / 9),
      out: 1.6,
    };
    s.sang.blood.curtain({ x, z, ...crest, ...life, seed: i * 19 });
  }
  for (let i = 0; i < 8; i++) {
    const [x, z] = nestSpot(12 + 14 * spent(t * 1.6) * dice(i, 7) * 1.4, (dice(i, 8) - 0.5) * 9);
    s.dust(x, ground(x, z) + 1.4 + t, z, 2.6 + t * 1.6, i, 0.12 + t * 0.26, BLOOD_MIST);
  }
  const [x, z] = nestSpot(30, 0);
  bloodCrown(s, x, z, t - FOOT, 5, 6.5, 13, 6);
  for (let i = 0; i < 5; i++) bloodSpray(s, [x, floorY(x, z) + 0.6, z], t - FOOT - 0.07 * i, 12, 12, 0.9, 29 + i * 17);
}
const along = (v: number): [number, number, number] => {
  const [a, b] = [nestSpot(0, 0), nestSpot(1, 0)];
  return [(b[0] - a[0]) * v, -3, (b[1] - a[1]) * v];
};
/** Off the spires, once round, and together where she will be; a few go on circling her until she has landed. */
function swarm(s: Brood, t: number, body: Point): void {
  for (let i = 0; i < 240; i++) {
    const j = i * 5 + 3;
    const late = 0.45 * dice(j, 1);
    const stays = i % 10 === 0;
    const home: Point = [
      body[0] + 2.4 * Math.sin(i * 2.4) * dice(j, 2),
      body[1] + 17 * (dice(j, 3) - 0.45),
      body[2] + 2.4 * Math.cos(i * 2.4) * dice(j, 2),
    ];
    const [r, high, wind] = [15 + 9 * dice(j, 4), 21 + 21 * dice(j, 5), dice(j, 6) * TAU];
    const at = (k: number): Point => {
      const w = wind + k * (3.6 + 0.9 * dice(j, 7));
      const [ox, oz] = nestSpot(Math.sin(w) * r + 3, Math.cos(w) * r);
      const gathers = smooth((k - 1.05 - 0.35 * dice(j, 8)) / 0.8);
      const [hx, hy, hz] = stays ? round(body, k, i) : home;
      const up = floorY(ox, oz) + high * (0.55 + 0.45 * spent(k * 3)) + 2 * Math.sin(k * 5 + i);
      return [ox + (hx - ox) * gathers, up + (hy - up) * gathers, oz + (hz - oz) * gathers];
    };
    const own = t - late * 0.4;
    const ends = stays ? OPENS : 1.85 + 0.35 * dice(j, 8);
    batAlong(s, at, own, (1.9 + 1.1 * dice(j, 9)) * unit(own * 5) * unit((ends - own) * 7), j);
  }
}
const round = (p: Point, k: number, i: number): Point => {
  const w = k * 3.4 + i;
  const r = 4.5 + 1.8 * Math.sin(i);
  return [p[0] + Math.sin(w) * r, p[1] + 6 * Math.sin(k * 1.3 + i * 0.7), p[2] + Math.cos(w) * r];
};
/** Roses on both sides of her way, each opening as she comes by; they break when her umbrella has opened. */
function garden(s: Brood, t: number): void {
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1;
    const row = i >> 1;
    const [x, z] = nestSpot(27.5 + 3.6 * row, side * (6.2 + 1.3 * (row % 2) + 0.5 * row));
    const own = t - 2.5 - 0.4 * row;
    if (own <= 0) continue;
    const big = 0.8 + 0.4 * dice(i, 31);
    const b = t - WITHERS - 0.05 * row;
    if (b > 0) {
      petalStorm(s, [x, floorY(x, z) + 0.6, z], b, { n: 5, r: 0.8, high: 2, long: 2.4 * big, speed: 9 }, i * 101);
      continue;
    }
    flower(s, x, z, big * spent(own * 5), smooth((own - 0.12) / 0.7), i);
    if (own < 1) bloodSpray(s, [x, floorY(x, z) + 0.4, z], own, 7, 7, 0.45, i * 37);
  }
}
/** One rose `open` 0..1. */
function flower(s: Brood, x: number, z: number, big: number, open: number, seed: number): void {
  const y = floorY(x, z) - 0.1;
  for (const [k, n] of [6, 5].entries())
    for (let i = 0; i < n; i++) {
      const turn = (i / n) * TAU + k * 0.6 + seed;
      const r = (0.55 - 0.25 * k) * big;
      const lean = -0.15 + open * (1.15 - 0.5 * k);
      const p = [x + Math.sin(turn) * r, y, z + Math.cos(turn) * r] as const;
      s.sang.solid.petal(p, turn + Math.PI, lean, (3.1 - 0.7 * k) * big, (2.7 - 0.6 * k) * big, 0.5 + 0.4 * (1 - open));
    }
}
