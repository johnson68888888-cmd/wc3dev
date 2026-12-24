// The master's last word. The light of the field is drawn off into a black sun under its crown; two lanes stay lit
// through its shadow. Then everything stops for a breath, and she brings it down.
import { BLACK_SUN } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { sunAsh } from './folio-show.ts';
import { inLight, sunCrown } from './fusion-show.ts';
import { sunHeight } from './gear.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  cutShort,
  dustWave,
  easedTo,
  flash,
  ground,
  HUES,
  jar,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';
import { sunWreck } from './volley-show.ts';

const TAU2 = Math.PI * 2;
const { r: R, snap, land } = BLACK_SUN;

const dusk: SignShow = (l, s, a) => {
  const cut = cutShort(s.path[0]);
  // broken off: the light runs back at once
  const left = cut < 0 ? 1 : 1 - span(cut, 0, 0.5);
  if (left <= 0 || a > land + 2.4) return;
  const { x, z } = s;
  const y = groundY(x, z);
  // the lanes stay lit until the last of the cards has struck
  const after = easedTo(a, land + 1.7, land + 2.35);
  const dark = easedTo(a, 0.15, 1.1) * left * (1 - after);
  const tense = easedTo(a, 0.8, snap);
  l.eclipse.shade(x, z, R, dark, s.yaw, (0.55 + 0.45 * tense) * (1 - after), a < land ? tense : 1 - after, a);
  if (a >= land + 0.45) return;
  const h = sunHeight(a);
  const size = 4.4 * easedTo(a, 0.45, 1.5) * (0.35 + 0.65 * left) * (1 - easedTo(a, land + 0.08, land + 0.45));
  const calm = span(a, snap, snap + 0.05) * (1 - span(a, snap + 0.1, snap + 0.2));
  const drop = span(a, snap + 0.1, land);
  l.eclipse.sun([x, y + h, z], size, a, (0.7 + tense * 0.8 + drop) * left, calm * 0.75, 1 + drop * 0.1);
  sunCrown(l, s, a, h, left);
  if (cut >= 0) return;
  if (a < snap) feed(l, s, a, h, tense);
  else if (a > snap + 0.1 && a < land) fallen(l, s, a, h);
};
/** The light it drinks: streams from the rim of its shadow, stars off the ground, the ground itself in lumps. */
const feed = (l: Loom, s: Parameters<SignShow>[1], a: number, h: number, tense: number): void => {
  const heart = [s.x, s.y + h, s.z];
  const on = easedTo(a, 0.35, 0.8);
  for (let k = 0; k < 6; k++) {
    const turn = s.yaw + ((k + 0.5) / 6) * TAU2 + a * 0.35;
    const foot = ground(s.x + Math.sin(turn) * R * 0.96, s.z + Math.cos(turn) * R * 0.96, 0.1);
    const bow = 2.6 + Math.sin(a * 2 + k) * 0.7;
    const at = (u: number): number[] => {
      const p = partWay(foot, heart, u);
      const w = Math.sin(Math.PI * u) * bow;
      return [p[0] + Math.cos(turn) * w, p[1] - w * 0.5, p[2] - Math.sin(turn) * w];
    };
    streamer(at, 18, 0.16 + 0.12 * tense, HUES.sun, on * (0.55 + 0.45 * tense), true);
    for (let i = 0; i < 4; i++) {
      const u = (a * (0.7 + 0.5 * tense) + i / 4 + k * 0.13) % 1;
      l.glint(at(u), 0.9 * (1 - u * 0.5), HUES.sun, on * 1.3 * Math.sin(Math.PI * u));
    }
  }
  for (let k = 0; k < 90; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 351), dice(k + s.seed, 352), dice(k + s.seed, 353)];
    const u = (a * (0.35 + 0.5 * d3) + d1) % 1;
    const out = R * Math.sqrt(d2) * (1 - u) ** 0.7 + 1;
    const turn = d3 * TAU2 + a * 0.5 + u * 2;
    const p = [s.x + Math.cos(turn) * out, s.y + 0.2 + (h - 0.5) * u * u, s.z + Math.sin(turn) * out];
    l.glint(p, 0.32 + 0.3 * d1, HUES.star, on * Math.min(1, u * 6) * (1 - u) * 1.3);
  }
  rubble(l, s, a, h, tense);
  if (a > 0.9) jar(0, 0.012 * tense);
};
/** Slabs of the ground come loose and hang under it; the snap lets go of them. */
function rubble(l: Loom, s: Parameters<SignShow>[1], a: number, h: number, tense: number): void {
  for (let k = 0; k < 46; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 361), dice(k + s.seed, 362), dice(k + s.seed, 363)];
    const out = (0.25 + 0.75 * Math.sqrt(d1)) * R * 0.9;
    const turn = d2 * TAU2 + a * 0.12;
    const [dx, dz] = [Math.cos(turn) * out, Math.sin(turn) * out];
    if (inLight(dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw), 0.5)) continue;
    const u = easedTo(a, 0.7 + d3 * 0.5, snap + 0.2);
    if (u <= 0) continue;
    const [x, z] = [s.x + dx * (1 - 0.3 * u), s.z + dz * (1 - 0.3 * u)];
    const w = 0.35 + 0.75 * d2;
    const y = groundY(x, z) + u * (h - 3) * (0.25 + 0.6 * d3);
    l.storm.fire.rock.push(
      x,
      y,
      z,
      w,
      w * 0.6,
      w * 0.85,
      d1 * 9 + a * d3,
      a * (0.6 + d1),
      d2 * 4,
      0.12 + 0.35 * tense * d3,
    );
  }
}
/** Down with it: the air tears along its sides. */
const fallen = (_l: Loom, s: Parameters<SignShow>[1], a: number, h: number): void => {
  const u = span(a, snap + 0.1, land);
  for (let k = 0; k < 14; k++) {
    const turn = (k / 14) * TAU2 + a * 2;
    const [cx, cz] = [Math.cos(turn), Math.sin(turn)];
    const top = 3 + 9 * u * (0.6 + 0.4 * dice(k, 371));
    streamer(
      (v) => {
        const out = 3.4 * (1 - 0.35 * (1 - v));
        return [s.x + cx * out, s.y + h + top * (1 - v), s.z + cz * out];
      },
      6,
      0.32,
      HUES.sun,
      u * 0.8,
    );
  }
};
/** A thinner light than the sun's own, for a front that runs far. */
const EDGE = [0.75, 0.42, 0.14] as const;
/** Slabs of the ground stand up round the hole, tipped away from it, and sink back at the end. */
function brink(l: Loom, s: Parameters<SignShow>[1], a: number): void {
  const up = easedTo(a, 0.02, 0.16) * (1 - easedTo(a, 4.4, 5.4));
  if (up <= 0) return;
  for (let k = 0; k < 30; k++) {
    const [d1, d2] = [dice(k + s.seed, 375), dice(k + s.seed, 376)];
    const turn = (k / 30) * TAU2 + d1 * 0.12;
    const out = 4.6 + (k % 3) * 0.75 + d2 * 0.5;
    const [x, z] = [s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out];
    const w = 1.1 + 0.9 * d2;
    l.storm.fire.rock.push(
      x,
      groundY(x, z) - 0.4 + (0.55 + 0.3 * d1) * up,
      z,
      w * 0.55,
      w * 1.3 * up,
      w * 0.9,
      -turn,
      0,
      -0.55 - 0.3 * d1,
      1.1 * (1 - easedTo(a, 0.6, 3.4)),
    );
  }
  for (let k = 0; k < 9; k++) {
    const turn = dice(k + s.seed, 377) * TAU2;
    const r = 2.6 * Math.sqrt(dice(k + s.seed, 378));
    const h = 2.6 * (1 - easedTo(a, 1.4, 3.6)) * easedTo(a, 0.1, 0.3);
    const [x, z] = [s.x + Math.cos(turn) * r, s.z + Math.sin(turn) * r];
    if (h > 0.1) l.storm.fire.flame(x, groundY(x, z), z, h, 1.5, s.seed + k + 70, 0.95);
  }
}
/** Which way the cracks run, none along a lane. */
const RENTS = [-1.05, -0.62, 0.55, 1.02, Math.PI - 0.95, Math.PI - 0.5, Math.PI + 0.58, Math.PI + 1.1, 0, Math.PI];

const sunfall: SignShow = (l, s, a) => {
  if (a > 5.5) return;
  const { x, y, z } = s;
  jar(a, 0.16, 0.5);
  // the first instant is one hard white line of light round it, then fire from the ground
  if (a < 0.34) {
    l.storm.glow(x, y + 1.4, z, 17 * (0.5 + a), HUES.sun, 1.5 * flash(a, 0.34));
    l.storm.glow(x, y + 1.2, z, 7, HUES.pale, 1.6 * flash(a, 0.16));
  }
  l.storm.ring(x, y, z, R * 1.05, EDGE, s.seed, a / 0.5);
  brink(l, s, a);
  sunWreck(l, s, a);
  sunAsh(l, s, a);
  l.storm.melt.curtain({
    x,
    z,
    yaw: 0,
    rx: 3,
    rz: 3,
    high: 5.2,
    out: 6.5,
    age: a,
    rise: 0.16,
    hang: 0.08,
    fall: 0.5,
    run: 0.7,
    seed: s.seed,
  });
  l.storm.melt.curtain({
    x,
    z,
    yaw: 0,
    rx: 1.4,
    rz: 1.4,
    high: 9,
    out: 2.2,
    age: a - 0.05,
    rise: 0.14,
    hang: 0.14,
    fall: 0.6,
    run: 0.4,
    seed: s.seed + 5,
  });
  if (a < 0.1) l.storm.fire.field.ring(x, z, 0, 4.3, 1, 1);
  thrownUp(l, s, a);
  starburst(l, [x, y + 1, z], 90, 26, 0.7, HUES.sun, a, s.seed, 1.4, 9);
  dustWave(l, x, z, R * 1.25, 26, a - 0.04, s.seed, 1.6);
  for (const [k, turn] of RENTS.entries()) rent(l, s, a, s.yaw + turn, R * (0.8 + 0.25 * dice(k + s.seed, 381)), k);
};
/** One jagged crack from the middle outwards, fire standing in it a while. */
function rent(l: Loom, s: Parameters<SignShow>[1], a: number, turn: number, long: number, k: number): void {
  const reach = long * easedTo(a, 0, 0.3);
  const hot = (1 - easedTo(a, 1.6, 4.6)) * (0.75 + 0.25 * Math.sin(a * 7 + k));
  let was: [number, number] = [s.x + Math.sin(turn) * 1.4, s.z + Math.cos(turn) * 1.4];
  for (let i = 1; i <= 4; i++) {
    const far = (long * i) / 4;
    if (far - long / 4 > reach) return;
    const off = (dice(k * 7 + i + s.seed, 391) - 0.5) * 1.5;
    const to = castAhead({ x: s.x, z: s.z, yaw: turn }, Math.min(far, reach), off);
    l.crack(was, to, 1.75 - i * 0.28, HUES.sun, hot, s.seed + k * 5 + i);
    const age = a - i * 0.07;
    if (age > 0 && age < 1.5) {
      const mid = partWay([...was, 0], [...to, 0], 0.5);
      const h = 3.4 * Math.sin(Math.PI * Math.min(1, age / 1.5) ** 0.45) * (1.1 - i * 0.16);
      l.storm.fire.flame(mid[0], groundY(mid[0], mid[1]), mid[1], h, 1.5, s.seed + k * 3 + i, 0.95);
    }
    was = to;
  }
}
/** What was hanging comes down round it, and the ground goes up. */
function thrownUp(l: Loom, s: Parameters<SignShow>[1], a: number): void {
  if (a > 3) return;
  for (let k = 0; k < 80; k++) {
    const [d1, d2, d3] = [dice(k + s.seed, 401), dice(k + s.seed, 402), dice(k + s.seed, 403)];
    const turn = d1 * TAU2;
    const [vh, vy] = [5 + 13 * d2, 7 + 13 * d3];
    const lands = (2 * vy) / 21;
    const t = Math.min(a, lands);
    const out = 1.5 + vh * t * (1 - 0.12 * t);
    const [x, z] = [s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out];
    const w = (0.3 + 0.8 * d3 * d1) * (1 - easedTo(a, 2.2, 3));
    const y = groundY(x, z) + Math.max(0.05, vy * t - 10.5 * t * t);
    l.storm.fire.rock.push(
      x,
      y,
      z,
      w,
      w * 0.7,
      w * 0.9,
      d1 * 9 + t * 4,
      t * (4 + 5 * d2),
      d3 * 5,
      Math.max(0, 1.3 - a * 0.7) * d2,
    );
  }
}
export const SUN_SIGNS: Readonly<Record<string, SignShow>> = { dusk, sunfall };
