// The walk nobody sees: black cuts hang through the crowd, nothing moves but the light along them; then fingers snap
// and all of them open at once.
import { MOMENT, TRINE } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { rends, rubble } from './debris.ts';
import { cutLeaves, heldLeaves } from './folio-show.ts';
import { heldBreath, letGo } from './fusion-show.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  cutShort,
  dustWave,
  easedTo,
  facing,
  flash,
  ground,
  HUES,
  jar,
  type SignShow,
  starburst,
} from './spells.ts';
import { arrival } from './trio-view.ts';

type S = Parameters<SignShow>[1];
const SOOT = [0.045, 0.035, 0.05] as const;
/** The cut `k`: its middle, half its length and how it lies in the eye. */
function cutOf(s: S, k: number): { p: [number, number, number]; half: number; roll: number } {
  const d = (n: number): number => dice(k + s.seed, 1000 + n);
  const [x, z] = castAhead(s, (d(1) - 0.5) * s.size * 1.05, (d(2) - 0.5) * s.size * 1.05);
  const roll = (k % 2 ? 1 : -1) * (0.1 + 0.95 * d(3) ** 1.3);
  return { p: ground(x, z, 1.5 + 1.9 * d(4)), half: 7.4 + 4.4 * d(5), roll };
}
/** The point `u` -1..1 along a cut, turned to the eye as it is. */
function along({ p, half, roll }: ReturnType<typeof cutOf>, yaw: number, u: number): [number, number, number] {
  const out = Math.cos(roll) * half * u;
  return [p[0] + Math.cos(yaw) * out, p[1] + Math.sin(roll) * half * u, p[2] - Math.sin(yaw) * out];
}
function oneCut(l: Loom, s: S, a: number, k: number, left: number): void {
  const since = a - k * MOMENT.every;
  if (since <= 0) return;
  const c = cutOf(s, k);
  const yaw = facing(s.yaw, c.p[0], c.p[2]);
  const b = a - MOMENT.snap - k * 0.012;
  const open = b < 0 ? 0.04 * (1 + Math.sin(a * 40 + k)) : easedTo(b, 0, 0.07) * (1 - easedTo(b, 0.13, 0.34));
  const light = left * (1 - easedTo(b, 0.18, 0.36)) * (1 + 1.2 * flash(since, 0.14));
  const long = c.half * easedTo(since, 0, 0.055);
  l.grand.slits.put(c.p, yaw, 0, c.roll, [long, 1.5, 1], [open, light, k * 3.7 + (s.seed % 90), a]);
  const way = k % 2 ? 1 : -1;
  // she passes, no more than a tear of shadow with a spark at its tip
  for (let j = 0; j < 6; j++) {
    const u = -1 + j / 2.5;
    const old = since - j * 0.009;
    if (old > 0 && old < 0.5) l.storm.dust(...along(c, yaw, u * way), 1.7, s.seed + k * 7 + j, old / 0.5, SOOT);
  }
  if (since < 0.09) l.glint(along(c, yaw, way * (2 * (since / 0.09) - 1)), 2.2, HUES.pale, 2);
  // while all stands still a light runs along every edge
  if (b < 0) l.glint(along(c, yaw, ((a * 1.9 + k * 0.37) % 1) * 1.8 - 0.9), 0.55, HUES.pale, 1.5 * left);
  else if (b < 0.7)
    for (const u of [-0.5, 0.1, 0.6]) starburst(l, along(c, yaw, u), 5, 13, 0.5, HUES.sun, b, k, 0.6, 9);
}
const thousand: SignShow = (l, s, a) => {
  if (a > MOMENT.snap + 0.9) return;
  const cut = cutShort(s.path[0]);
  const left = cut < 0 || a > MOMENT.snap ? 1 : 1 - easedTo(cut, 0, 0.25);
  if (left <= 0) return;
  heldBreath(l, s, a, left);
  heldLeaves(l, s, a, left);
  for (let k = 0; k < MOMENT.cuts; k++) oneCut(l, s, a, k, left);
  if (a < MOMENT.cuts * MOMENT.every) jar(a % MOMENT.every, 0.025, MOMENT.every);
  // the light goes out of the ground they stand on
  const dark = a / (MOMENT.snap + 0.5);
  for (let k = 0; k < 16; k++) {
    const turn = k * 2.4 + a * 0.5;
    const r = s.size * Math.sqrt((k + 0.5) / 16) * 0.85;
    const [x, z] = [s.x + Math.cos(turn) * r, s.z + Math.sin(turn) * r];
    if (dark < 1) l.storm.dust(x, groundY(x, z) + 0.35, z, 3, s.seed + k + 60, 0.12 + 0.88 * dark, SOOT);
  }
};
const sundered: SignShow = (l, s, a) => {
  if (a > 2.6) return;
  const { x, y, z, size } = s;
  jar(a, 0.18, 0.45);
  letGo(l, s, a);
  cutLeaves(l, s, a);
  l.storm.glow(x, y + 1.8, z, 9, HUES.sun, 1.1 * flash(a - 0.03, 0.2));
  rends(l, s, 11, size * 1.25, HUES.sun, a, 2.2);
  rubble(l, s, 80, 17, 0.75, a, 0.8);
  dustWave(l, x, z, size * 1.35, 22, a, s.seed, 1.3);
  if (a > 1.2) return;
  for (let k = 0; k < 14; k++) {
    const turn = k * 2.4;
    const r = size * 0.85 * Math.sqrt((k + 0.5) / 14);
    const u = (a - 0.05 - 0.09 * dice(k, 1011)) / (0.55 + 0.4 * dice(k, 1012));
    if (u <= 0 || u >= 1) continue;
    const [px, pz] = [x + Math.cos(turn) * r, z + Math.sin(turn) * r];
    const h = 4.4 * Math.sin(Math.PI * u ** 0.4) * (0.6 + 0.6 * dice(k, 1013));
    l.storm.fire.flame(px, groundY(px, pz) - 0.4, pz, h, 1.8, s.seed + k, 0.92);
  }
};
/** What is left where she stood, and what gathers where she stands again. */
const stepout: SignShow = (l, s, a) => {
  if (a > 0.8) return;
  for (let k = 0; k < 12; k++) {
    const [d1, d2] = [dice(k + s.seed, 1021), dice(k + s.seed, 1022)];
    const [x, z] = castAhead(s, 5 * d1 * easedTo(a, 0, 0.16), (d2 - 0.5) * 1.6);
    l.storm.dust(x, s.y + 0.5 + 4.6 * d2, z, 2.1, s.seed + k, a / (0.45 + 0.35 * d1), SOOT);
  }
  starburst(l, [s.x, s.y + 2.8, s.z], 20, 9, 0.4, HUES.sun, a, s.seed, 0.55, 3);
};
const stepin: SignShow = (l, s, a) => {
  if (a > 0.8) return;
  for (let k = 0; k < 14; k++) {
    const [d1, d2] = [dice(k + s.seed, 1023), dice(k + s.seed, 1024)];
    const turn = d1 * Math.PI * 2;
    const r = 0.5 + 1.7 * easedTo(a, 0, 0.5);
    const [x, z] = [s.x + Math.cos(turn) * r, s.z + Math.sin(turn) * r];
    l.storm.dust(x, s.y + 0.4 + 5 * d2, z, 1.9, s.seed + k, a / (0.35 + 0.4 * d1), SOOT);
  }
  starburst(l, [s.x, s.y + 3, s.z], 24, 7, 0.4, HUES.sun, a, s.seed, 0.6, 2);
};
const trinity: SignShow = (l, s, a) => {
  const places = [1, -1].map((side) => {
    const [x, z] = castAhead(s, -TRINE.back, side * TRINE.side);
    return [x, s.y + TRINE.up + 2.6, z];
  });
  arrival(l, places, a, s.seed);
};
export const MOMENT_SIGNS: Readonly<Record<string, SignShow>> = { thousand, sundered, stepout, stepin, trinity };
