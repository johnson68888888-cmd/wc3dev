// The empress's own hand: a cut of night that burns afterwards, the ground closed in a fist and flung down, and who she
// was coming out of her shadow.
import { STROKE } from '../data/arcane-lord.ts';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { rends, rubble } from './debris.ts';
import { CUTWISE } from './grand/cuts.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
  dustWave,
  easedTo,
  flash,
  ground,
  HUES,
  jar,
  leaning,
  type SignShow,
  span,
  starburst,
  streamer,
} from './spells.ts';

type S = Parameters<SignShow>[1];
const LAP4 = Math.PI * 2;
const SOOT = [0.1, 0.08, 0.1] as const;
const blackcut: SignShow = (l, s, a) => {
  if (a > 0.6) return;
  jar(a, 0.05, 0.18);
  const u = span(a, 0, 0.24);
  const tip = s.path[0] ?? 1;
  const on = easedTo(a, 0, 0.03) * (1 - easedTo(a, 0.26, 0.42));
  for (let k = 0; k < 2; k++) {
    const [x, z] = castAhead(s, Math.max(0, s.size * u - k * 2.6) + 0.4, 0);
    l.grand.cuts.put(
      [x, groundY(x, z) + 2.1, z],
      s.yaw,
      0,
      leaning(s.yaw, x, z, 0.32 - tip * 0.1),
      5.6 * (0.6 + 0.4 * Math.min(1, u * 3)),
      [CUTWISE.night, on * (1 - 0.65 * k), s.seed + k, a],
    );
  }
  for (let k = 0; k < 8; k++) {
    const f = (k / 7) * s.size;
    const since = a - (f / s.size) * 0.24;
    const [x, z] = castAhead(s, f, Math.sin(k * 2.4) * 2);
    if (since > 0) l.storm.dust(x, groundY(x, z) + 0.8, z, 2.2, s.seed + k, since / 0.5, SOOT);
  }
};
/** One of the three lines it leaves, `j` -1..1. */
function burnt(l: Loom, s: S, a: number, j: number): void {
  const n = 7;
  const at = (i: number): [number, number] => {
    const bow = j * STROKE.night * 0.52 * Math.sin((Math.PI * (i + 0.6)) / (n + 1));
    return castAhead(s, (i / n) * s.size, bow + Math.sin(i * 2.1 + j) * 0.35);
  };
  for (let k = 0; k < n; k++) {
    const since = a - k * 0.018;
    if (since < 0) return;
    l.crack(at(k), at(k + 1), j ? 0.9 : 1.6, HUES.coal, 1 - easedTo(since, 0.5, 1.6), s.seed + k + j * 9);
    const u = since / (0.5 + 0.35 * dice(k + j * 7 + s.seed, 971));
    if (u >= 1) continue;
    const [x, z] = at(k + 0.5);
    const y = groundY(x, z);
    const h = (j ? 2.6 : 4) * Math.sin(Math.PI * u ** 0.4);
    l.storm.fire.flame(x, y - 0.5, z, h, 1.5, s.seed + k + j * 5, 0.85);
    if ((k + j) % 2 === 0) starburst(l, [x, y + 0.4, z], 6, 8, 0.36, HUES.blood, since, s.seed + k, 0.6, 12);
    l.storm.dust(x, y + 0.8 + since * 2, z, 1.8, s.seed + k, since / 1.1, SOOT);
  }
}
/** Half a beat later what was cut knows it: the line opens and burns. */
const scorch: SignShow = (l, s, a) => {
  if (a > 1.7) return;
  jar(a, 0.045, 0.2);
  for (const j of [-1, 0, 1]) burnt(l, s, a, j);
};
/** Middle of the ball over the field at second `a` since the fist closed; `until` it comes down. */
const FLUNG = 0.55;
const ballAt = (s: S, a: number): number[] => {
  const up = easedTo(a, 0, 0.34);
  const down = span(a, 0.45, FLUNG) ** 2;
  return [s.x, s.y + 0.8 + 7.6 * up * (1 - down), s.z];
};
const torn: SignShow = (l, s, a) => {
  if (a > FLUNG) return;
  jar(0, 0.02 + 0.04 * a);
  const heart = ballAt(s, a);
  for (let k = 0; k < 150; k++) {
    // three shells of it, the inner ones closing the gaps of the outer
    const r = 1.75 - 0.5 * (k % 3);
    const [d1, d2, d3] = [dice(k + s.seed, 981), dice(k + s.seed, 982), dice(k + s.seed, 983)];
    const turn = d1 * LAP4 + a * 3 * d3;
    const out = s.size * Math.sqrt(d2);
    const u = easedTo(a, 0.16 * d3, 0.2 + 0.16 * d3);
    const cos = d2 * 2 - 1;
    const rim = Math.sqrt(1 - cos * cos) * r;
    const home = [heart[0] + Math.cos(turn) * rim, heart[1] + cos * r, heart[2] + Math.sin(turn) * rim];
    const [x, z] = [s.x + Math.cos(turn) * out, s.z + Math.sin(turn) * out];
    const p = [x + (home[0] - x) * u, groundY(x, z) + (home[1] - groundY(x, z)) * u ** 1.4, z + (home[2] - z) * u];
    const w = 0.55 + 0.75 * d3;
    l.storm.fire.rock.push(p[0], p[1], p[2], w, w * 0.75, w, turn + a * 3 * (1 - u), a * 6 * (1 - u), k, 0.25 * u);
  }
  // black threads from the ground into the fist's grip
  for (let k = 0; k < 11; k++) {
    const turn = (k / 11) * LAP4 + a * 2.4;
    streamer(
      (u) => {
        const out = s.size * (1 - u) + 0.6;
        return [
          s.x + Math.cos(turn + u * 1.8) * out,
          s.y + 0.2 + (heart[1] - s.y) * u * u,
          s.z + Math.sin(turn + u * 1.8) * out,
        ];
      },
      14,
      0.16,
      HUES.coal,
      0.9 * easedTo(a, 0, 0.1),
    );
  }
  rends(l, s, 8, s.size, HUES.coal, 0.3, 2);
  dustWave(l, s.x, s.z, s.size, 14, a, s.seed, 0.8);
  l.storm.glow(heart[0], heart[1], heart[2], 2.4, HUES.blood, 0.22 * easedTo(a, 0.25, 0.45));
};
const flung: SignShow = (l, s, a) => {
  if (a > 2.2) return;
  jar(a, 0.13, 0.4);
  l.storm.glow(s.x, s.y + 1.2, s.z, 8, HUES.blood, 1.1 * flash(a, 0.25));
  rubble(l, s, 90, 16, 0.9, a, 0.25);
  rends(l, s, 11, s.size * 1.35, HUES.coal, a, 2.2);
  dustWave(l, s.x, s.z, s.size * 1.6, 24, a, s.seed, 1.3);
  starburst(l, [s.x, s.y + 0.8, s.z], 50, 18, 0.6, HUES.blood, a, s.seed, 1, 12);
  if (a < 0.05) l.storm.fire.field.ring(s.x, s.z, 0, s.size * 0.5, 0.4, 0.7);
};
/** Two streams of shadow and stars run out from behind her and stand up on either side. */
const trinity: SignShow = (l, s, a) => {
  if (a > 1.4) return;
  jar(a, 0.05, 0.25);
  for (const side of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const at = (u: number): number[] => {
        const [x, z] = castAhead(s, -2.6 * u, side * 3.4 * u);
        const turn = u * 5 + k * 1.26 + a * 6;
        const r = 1.1 * u;
        return [x + Math.cos(turn) * r, s.y + 0.6 + 4.6 * u * ((k + 1) / 5), z + Math.sin(turn) * r];
      };
      const u = easedTo(a, 0, 0.4);
      streamer((v) => at(u * v), 18, 0.24, side > 0 ? HUES.arcane : HUES.ink, 1 - span(a, 0.6, 1.3));
    }
  starburst(l, ground(s.x, s.z, 2.5), 40, 10, 0.5, HUES.blood, a, s.seed, 0.8, 2);
};
export const EMPRESS_SIGNS: Readonly<Record<string, SignShow>> = { blackcut, scorch, torn, flung, trinity };
