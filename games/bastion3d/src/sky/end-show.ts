// 天穹终焉: the night falls, everything loose rises and stands still, the middle draws it in until it is a point, and
// the point lets go.
import { END } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { type Ink, ribbonPoint } from '../fx/strike-batch.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { out3, quake } from './blow-show.ts';
import { devourer, orbits } from './dragon-show.ts';
import type { Tempest } from './storm.ts';
import { BLUE, fade, type Show, STARLIGHT } from './tones.ts';
import { PALE, voltArc } from './volt.ts';
import type { Note } from './war.ts';

// 天穹终焉: the night falls, everything loose rises and stands still, the middle draws it in until it is a point, and
// the point lets go.

const clip = (u: number) => Math.min(1, Math.max(0, u));
const ease = (u: number) => clip(u) ** 2 * (3 - 2 * clip(u));
const ARM: Ink = [0.16, 0.5, 1.7];
const HOT: Ink = [0.9, 1.35, 2.1];
/** Stones of the field, each with its own height; they are drawn in by `draw` 0..1. */
const STONES = 64;

function stones(s: Tempest, n: Note, t: number, draw: number): void {
  // they climb until time stops, hang there, and only the middle moves them again
  const climb = ease((Math.min(t, END.still) - END.night - 0.15) / (END.still - END.night));
  if (climb <= 0) return;
  for (let i = 0; i < STONES; i++) {
    const own = clip(draw * 1.5 - 0.5 * dice(n.seed + i, 1));
    const r0 = END.r * (0.2 + 0.74 * Math.sqrt(dice(n.seed + i, 2)));
    const r = r0 * (1 - own ** 1.7);
    if (r < 0.7) continue;
    const turn = i * 2.4 + own * own * 7;
    const [x, z] = [n.x + Math.cos(turn) * r, n.z + Math.sin(turn) * r];
    const up = 0.3 + climb * (1 + 6.5 * dice(n.seed + i, 3));
    const y = groundY(x, z) + up + (END.high - up) * own;
    const big = (0.14 + 0.38 * dice(n.seed + i, 4) ** 2) * (1 - own * 0.6);
    const spin = climb * 5 + own * 14 + i;
    s.fire.rock.push(x, y, z, big, big * 0.8, big * 1.1, spin, spin * 0.7, spin * 0.4, 0.12 + own * 0.8);
  }
}
/** Arms of light that wind into the middle, tighter and faster. */
function spiral(s: Tempest, n: Note, t: number, pull: number, on: number): void {
  if (on <= 0.02) return;
  const y0 = groundY(n.x, n.z) + 0.25;
  for (let k = 0; k < 6; k++)
    for (const [ink, w] of [
      [ARM, 0.4],
      [HOT, 0.1],
    ] as const)
      for (let i = 0; i <= 30; i++) {
        const u = i / 30;
        const r = END.r * 0.94 * (1 - u) ** (1 + pull) + 0.5;
        const turn = k * 1.047 + u * (2.2 + 4.5 * pull) + t * (0.7 + 3.4 * pull);
        const y = y0 + (END.high - 0.4) * u ** 2.4;
        const wide = w * Math.sin(Math.PI * Math.min(1, u * 1.04)) * (1 - 0.4 * u);
        const [c, d] = [Math.cos(turn), Math.sin(turn)];
        ribbonPoint(i === 0, n.x + c * r, y, n.z + d * r, c * wide, wide * 0.35, d * wide, ink, on * 0.75);
      }
  // what it swallows
  for (let i = 0; i < 30; i++) {
    const v = (t * (0.35 + 0.9 * pull) + dice(n.seed + i, 9)) % 1;
    const r = END.r * (1 - v) ** 1.5;
    const turn = i * 2.4 + v * (2 + 4 * pull);
    s.glow(
      n.x + Math.cos(turn) * r,
      y0 + END.high * v ** 2,
      n.z + Math.sin(turn) * r,
      0.4 + 0.4 * v,
      BLUE,
      1.5 * v * on,
    );
  }
}
/** Out of the night comes the head that ends it: it opens over the point, and bites as the point gives way. */
function ender(s: Tempest, n: Note, t: number, pull: number, shut: number): void {
  const near = ease((t - END.press - 0.5) / 0.9);
  const bite = ((t - END.shut) / (END.burst - END.shut)) ** 3;
  if (near > 0) {
    const lunge = t > END.shut ? bite : 0;
    devourer(s, n, 21 - 4 * near - 11 * lunge, 17 * near, 0.6 + pull + 1.5 * shut);
  }
}
/** The moment time stops runs out over the field as one clean ring. */
function stopped(s: Tempest, n: Note, stop: number): void {
  if (stop > 0 && stop < 0.5) {
    s.ring(n.x, n.y, n.z, END.r * out3(stop * 9), [0.9, 1.3, 2], n.seed + 1, stop / 0.5);
    s.glow(n.x, n.y + END.high, n.z, 9, BLUE, 1.6 * fade(stop, 0.3));
  }
}
/** The stage itself, from the falling night to the point; its clock is the skill's own. */
export const night: Show = (s, n, a) => {
  const t = a + END.night;
  const burst = t - END.burst;
  const spread = out3((t - END.night) * 4.2);
  const pull = ease((t - END.press) / (END.shut - END.press));
  const shut = ease((t - END.shut) / (END.burst - END.shut));
  if (burst > 1.1) return;
  const dark = burst < 0 ? 0.95 : 0.9 * fade(burst, 1.1) ** 1.6;
  const r = END.r * (burst < 0 ? spread : 1 + 0.1 * burst);
  s.cosmos.night(n.x, n.z, r, dark, 1 + shut * 1.4, pull * 3.2 + shut * 3, burst < 0 ? 1 + shut : fade(burst, 0.5));
  if (t < END.night + 0.5) s.ring(n.x, n.y, n.z, r * 1.05, BLUE, n.seed, (t - END.night) / 0.5);
  if (burst >= 0) return;
  stopped(s, n, t - END.still);
  stones(s, n, t, pull);
  orbits(s, n, t, pull, shut);
  ender(s, n, t, pull, shut);
  spiral(s, n, t, pull, ease((t - END.still) / 0.7) * (1 - shut * 0.7));
  const born = ease((t - END.still - 0.1) / 0.9);
  const size = (1.6 * born + 3.4 * pull) * (1 - 0.9 * shut);
  s.cosmos.heavy(
    n.x,
    n.y + END.high,
    n.z,
    size + 0.3 * shut * Math.sin(s.time * 60) * (1 - shut),
    born,
    s.time,
    0.35 + 0.4 * pull + shut * 2.4,
  );
  s.glow(n.x, n.y + END.high, n.z, 2 + 5 * pull * (1 - shut) + 2.4 * shut, BLUE, 0.5 * born + 1.2 * shut);
  // rings fall inwards, faster and faster
  if (pull > 0)
    for (let k = 0; k < 3; k++) {
      const v = (t * (0.8 + 1.6 * pull) + k / 3) % 1;
      s.ring(n.x, n.y, n.z, END.r * (1 - v) + 0.6, BLUE, n.seed + k, 0.72 - 0.5 * v * (0.4 + 0.6 * pull));
    }
  if (shut > 0)
    for (let i = 0; i < 9; i++) {
      const turn = i * 0.698 + s.time * 2;
      const far = END.r * (1 - shut * 0.85);
      const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
      voltArc(
        [x, groundY(x, z) + 0.2, z],
        [n.x, n.y + END.high, n.z],
        s.time,
        n.seed + i * 7,
        0.9,
        0.4 + 0.6 * shut,
        PALE,
      );
    }
};
function pillar(s: Tempest, n: Note, a: number): void {
  const { y } = n;
  const grow = Math.min(1, a / 0.06);
  const top: [number, number, number] = [n.x, y + 46 * grow, n.z];
  const thin = fade(a, 1);
  s.beam([n.x, y - 0.5, n.z], top, 13 * thin ** 0.6, BLUE, n.seed, a * 0.75);
  s.beam([n.x, y - 0.5, n.z], top, 6 * thin, [1.2, 1.5, 2.2], n.seed + 3, a * 0.8);
  s.beam([n.x, y - 0.5, n.z], top, 9 * thin, STARLIGHT, n.seed + 7, 0.3 + a * 0.65);
}
function spikes(s: Tempest, n: Note, a: number): void {
  const { y } = n;
  for (let i = 0; i < 26; i++) {
    const turn = i * 0.2417 + n.seed;
    const lift = i % 3 ? 0.22 : 0.75;
    s.jet(
      n.x,
      y + 1.2,
      n.z,
      Math.cos(turn),
      lift,
      Math.sin(turn),
      n.size * (0.85 + 0.45 * dice(n.seed + i, 1)) * Math.min(1, a * 11),
      2.7,
      i % 7 ? BLUE : STARLIGHT,
      n.seed + i,
      (a / 0.55) ** 1.5,
    );
  }
}
/** The point lets go: a pillar, four waves of ground, and stars that take their time coming down. */
export const end: Show = (s, n, a) => {
  const y = n.y;
  if (a < 2.6) quake(s, { ...n, size: n.size * 0.95, path: [4, 1] }, a);
  if (a < 1) pillar(s, n, a);
  s.glow(n.x, y + END.high * 0.6, n.z, n.size * 2.3, BLUE, 2.2 * fade(a, 0.34));
  s.glow(n.x, y + 2, n.z, n.size, [1.5, 1.75, 2.1], 1.7 * fade(a, 0.16));
  if (a < 0.55) spikes(s, n, a);
  for (let k = 0; k < 3; k++) {
    const b = a - k * 0.09;
    s.ring(n.x, y + k * 0.6, n.z, 2 + n.size * 1.25 * out3(b * 5), k === 1 ? STARLIGHT : BLUE, n.seed + k, b / 0.7);
  }
  if (a < 0.12)
    for (let i = 0; i < 30; i++) {
      const r = END.r * Math.sqrt(dice(n.seed + i, 11));
      s.fire.field.ring(n.x + Math.cos(i * 2.4) * r, n.z + Math.sin(i * 2.4) * r, 0, 2.2, 1, 0.95);
    }
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 40, 0.65, 15, n.seed, 0.9);
  throwSparks(s.fire, 0, 0, a, 50, 18, n.seed);
  embers(s, n, a);
};
function embers(s: Tempest, n: Note, a: number): void {
  for (let i = 0; i < 46; i++) {
    const life = 2.6 + 2.6 * dice(n.seed + i, 21);
    if (a > life) continue;
    const r = n.size * 1.1 * Math.sqrt(dice(n.seed + i, 22)) * out3(a * 4);
    const turn = i * 2.4 + 0.3 * Math.sin(a + i);
    const [x, z] = [n.x + Math.cos(turn) * r, n.z + Math.sin(turn) * r];
    const top = 5 + 13 * dice(n.seed + i, 23);
    const y = groundY(x, z) + Math.max(0.1, top * out3(a * 5) - 0.5 * a * a * (1 + dice(i, 24)) * 1.4);
    const beat = 0.65 + 0.35 * Math.sin(s.time * 11 + i * 3);
    s.glow(x, y, z, 0.55 + 0.35 * dice(i, 25), i % 5 ? BLUE : STARLIGHT, 1.6 * beat * fade(a, life));
  }
}
