// Five cards become one as tall as a tower. The beast itself steps out through its face, comes down before them, roars,
// and clears the field with one paw.
import { ART, FIVE, REIGN } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { claws, homeward, roarOf } from './beast-show.ts';
import { rends, rubble } from './debris.ts';
import { CARD_WIDE } from './grand/deck.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  cutShort,
  dustWave,
  easedTo,
  flash,
  HUES,
  jar,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

type S = Parameters<SignShow>[1];
const BIG = 20;
/** When the five are thrown together, and when the great one is whole. */
const MEET = 1.02;
const { card: STANDS } = FIVE;
/** The great card's middle: behind her, its foot in the ground. */
const wallAt = (s: S): number[] => {
  const [x, z] = castAhead(s, -3.6, 0);
  return [x, groundY(x, z) + BIG * 0.47, z];
};
function fan(l: Loom, s: S, a: number): void {
  if (a > MEET + 0.14) return;
  const out = easedTo(a, 0.2, 0.42);
  const meet = easedTo(a, 0.86, MEET + 0.1);
  const top = [...castAhead(s, -0.8, 0), 0];
  const heart = [top[0], s.y + 9.5, top[1]];
  for (let k = 0; k < 5; k++) {
    const turn = (k - 2) * 0.46 * out;
    const [x, z] = castAhead({ ...s, yaw: s.yaw - turn }, 2.7, 0);
    const p = partWay([x, s.y + 3.5 + 0.5 * Math.cos(turn * 2) + 0.06 * Math.sin(a * 5 + k), z], heart, meet);
    const lit = flash(a - 0.44 - k * 0.085, 0.4);
    const on = easedTo(a, 0.42 + k * 0.085, 0.48 + k * 0.085);
    if (a < 0.2) continue;
    // their pictures are turned outwards, to the foe
    l.grand.deck.put(p, s.yaw - turn + meet * 9, 0, (k - 2) * -0.1 * out, (1 + 0.95 * out) * (1 - 0.3 * meet), [
      k === 4 ? ART.beast : k,
      0.1 + 0.5 * on + 1.7 * lit,
      0,
      k,
    ]);
    l.glint(p, 2.8, HUES.pale, 1.3 * lit);
    if (meet > 0.05 && meet < 1)
      streamer((u) => partWay([x, s.y + 3.5, z], p, u), 8, 0.4, k % 2 ? HUES.arcane : HUES.star, 0.9);
  }
}
/** The seal in the air at her back: it is drawn while the cards light up, and goes into the great card. */
function halo(l: Loom, s: S, a: number, stay: number): void {
  const on = easedTo(a, 0.22, 0.42) * (1 - easedTo(a, STANDS - 0.06, STANDS + 0.08)) * stay;
  if (on <= 0) return;
  const [x, z] = castAhead(s, -2.2, 0);
  const r = 6.6 + 1.6 * easedTo(a, MEET, STANDS);
  l.grand.sigils.put([x, s.y + 6.4, z], s.yaw, 0, a * 0.55, r, [
    easedTo(a, 0.24, 0.98),
    on * (0.7 + 0.5 * flash(a - MEET, 0.4)),
    a,
    s.seed,
  ]);
  for (const k of [0, 1])
    l.grand.hoops.put(
      [x, s.y + 6.4, z],
      s.yaw + (k ? 1 : -1) * a * 1.6,
      Math.PI / 2 - 0.5 + k,
      0,
      r * (1.1 + 0.08 * k),
      [0.5 * on, 1.03 * easedTo(a, 0.4 + 0.1 * k, 0.95), k * 3],
    );
}
function tower(l: Loom, s: S, a: number, stay: number): void {
  const t = a - MEET;
  const gone = Math.max(span(a, 2.55, 3.2), 1 - stay);
  if (t < 0 || gone >= 1) return;
  const p = wallAt(s);
  // thrown open sideways, half a turn past, and still
  const u = span(t, 0, STANDS - MEET);
  const open = 1 - (1 - u) ** 3;
  const tall = BIG * (0.12 + 0.88 * open);
  l.grand.deck.put([p[0], s.y + 9.5 + (p[1] - s.y - 9.5) * open, p[2]], s.yaw + (1 - open) * 5, 0, 0, tall, [
    ART.beast,
    0.3 + 1.4 * flash(a - STANDS, 0.5) + 0.8 * flash(a - FIVE.beast, 0.8),
    gone,
    s.seed,
  ]);
  if (a > STANDS && a < STANDS + 0.6) {
    dustWave(l, p[0], p[2], 8, 16, a - STANDS, s.seed, 0.6);
    jar(a - STANDS, 0.07, 0.25);
  }
  const [half, y] = [(BIG * CARD_WIDE) / 2, s.y];
  for (let k = 0; k < 40; k++) {
    // dust of stars runs down its edges
    const v = (a * 0.4 + dice(k + s.seed, 871)) % 1;
    const side = k % 2 ? 1 : -1;
    const [x, z] = castAhead({ x: p[0], z: p[2], yaw: s.yaw }, 0.3 + v, side * (half + 0.2 * Math.sin(k)));
    l.glint(
      [x, y + BIG * 0.95 * (1 - v), z],
      0.55,
      k % 3 ? HUES.arcane : HUES.star,
      open * (1 - gone) * 1.5 * Math.sin(Math.PI * v),
    );
  }
}
function lion(l: Loom, s: S, a: number, stay: number): void {
  const t = a - FIVE.beast;
  const gone = Math.max(span(a, 3.05, 3.55), 1 - stay);
  if (t < 0 || gone >= 1) return;
  const [, x, y, z] = s.path;
  const wall = wallAt(s);
  const lands = REIGN.hits?.[0] ?? 0.5;
  const u = easedTo(t, 0, lands);
  const from = castAhead({ x: wall[0], z: wall[2], yaw: s.yaw }, -4.6, 0);
  const p = partWay([from[0], s.y + 1.5, from[1]], [x, y, z], u);
  p[1] += Math.sin(Math.PI * u) * 3.4;
  const [nx, nz] = [Math.sin(s.yaw), Math.cos(s.yaw)];
  const { whole } = l.grand;
  whole.show('Reign', t, p, s.yaw, FIVE.tall, gone, [nx, 0, nz, nx * wall[0] + nz * wall[2] + 0.12]);
  roarOf(l, whole.at('Jaw'), s.yaw, t - (REIGN.hits?.[1] ?? 0.85), 15, s.seed);
  if (gone > 0) homeward(l, p, [s.x, s.y + 4, s.z], a - 3.05, s.seed, FIVE.tall);
}
const fivefold: SignShow = (l, s, a) => {
  if (a > 4) return;
  const cut = cutShort(s.path[0]);
  const stay = cut < 0 ? 1 : 1 - span(cut, 0, 0.4);
  if (stay <= 0) return;
  if (cut < 0) fan(l, s, a);
  halo(l, s, a, stay);
  if (a > MEET && a < MEET + 1) starburst(l, [s.x, s.y + 9.5, s.z], 60, 20, 0.9, HUES.pale, a - MEET, s.seed, 0.9, 5);
  tower(l, s, a, stay);
  lion(l, s, a, stay);
};
const landed: SignShow = (l, s, a) => {
  if (a > 2) return;
  jar(a, 0.15, 0.45);
  rubble(l, s, 60, 15, 0.8, a, 0);
  rends(l, s, 11, s.size * 1.3, HUES.gloom, a, 2);
  dustWave(l, s.x, s.z, s.size * 1.5, 26, a, s.seed, 1.4);
};
const roar: SignShow = (l, s, a) => {
  if (a > 1.1) return;
  jar(a, 0.09, 0.6);
  // the ground itself is blown away from under the voice
  for (let k = 0; k < 34; k++) {
    const [d1, d2] = [dice(k + s.seed, 881), dice(k + s.seed, 882)];
    const f = s.size * (0.25 + 0.85 * (1 - Math.exp(-3.5 * a)) * (0.4 + 0.6 * d1));
    const [x, z] = castAhead({ ...s, yaw: s.yaw + (d2 - 0.5) * 1.8 }, f, 0);
    l.storm.dust(x, groundY(x, z) + 0.6 + a * 1.4, z, 2.6, s.seed + k, a / 1.1, [0.44, 0.4, 0.46]);
    if (k % 3 === 0) rubble(l, { ...s, x, z, seed: s.seed + k }, 2, 4, 0.35, a, 0);
  }
};
const swept: SignShow = (l, s, a) => {
  if (a > 2) return;
  jar(a, 0.16, 0.45);
  claws(l, s, a, 1, s.size, 1.2);
  const [x, z] = castAhead(s, s.size * 0.6, 0);
  starburst(l, [x, s.y + 2, z], 80, 24, 0.8, HUES.pale, a, s.seed, 1, 10);
};
export const FIVE_SIGNS: Readonly<Record<string, SignShow>> = { fivefold, landed, roar, swept };
