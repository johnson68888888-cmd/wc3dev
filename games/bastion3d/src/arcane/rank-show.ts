// The lesser court: rings of fire, chains, cold, the long shot, the shield, the hymn.
import { dice } from '../fx/dice.ts';
import { voltArc } from '../sky/volt.ts';
import { groundY } from '../world/heights.ts';
import type { Loom } from './loom.ts';
import {
  castAhead,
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
  VIOLET_BOLT,
} from './spells.ts';

const TAU6 = Math.PI * 2;
type S = Parameters<SignShow>[1];
type P3 = [number, number, number];
const firering: SignShow = (l, s, a) => {
  if (a > 0.9) return;
  jar(a, 0.02);
  const u = 1 - (1 - span(a, 0, 0.5)) ** 2;
  const n = 26;
  for (let k = 0; k < n; k++) {
    const turn = (k / n) * TAU6;
    const [x, z] = [s.x + Math.cos(turn) * s.size * u, s.z + Math.sin(turn) * s.size * u];
    l.storm.fire.flame(
      x,
      groundY(x, z),
      z,
      1.9 * Math.sin(Math.PI * Math.min(1, a / 0.7) ** 0.6),
      1.2,
      s.seed + k,
      0.95,
    );
  }
  l.storm.ring(s.x, s.y, s.z, s.size, HUES.fire, s.seed, a / 0.5);
  if (a < 0.05) l.storm.fire.field.ring(s.x, s.z, 0, 1.5, 0.9, 0.3);
};
const drawn: SignShow = (l, s, a) => {
  if (a > 0.36) return;
  voltArc([s.x + 0.6, s.y + 7, s.z], [s.x, s.y, s.z], l.time, s.seed, 0.8, 1 - a / 0.4, VIOLET_BOLT);
  l.storm.glow(s.x, s.y, s.z, 2.2, HUES.thunder, 0.9);
};
const link: SignShow = (l, s, a) => {
  if (a > 0.3) return;
  const to: P3 = [s.x, s.y, s.z];
  voltArc(s.path as unknown as P3, to, l.time, s.seed, 0.8 * s.size, 1 - a / 0.3, VIOLET_BOLT);
  l.glint(to, 1.6, HUES.pale, 1.4 * flash(a, 0.25));
};
const coldfan: SignShow = (l, s, a) => {
  if (a > 3) return;
  const y = groundY(s.x, s.z);
  for (let k = 0; k < 30; k++) {
    const [d1, d2] = [dice(k + s.seed, 591), dice(k + s.seed, 592)];
    const u = span(a, d1 * 0.16, 0.45 + d1 * 0.16);
    if (u <= 0 || u >= 1) continue;
    const turn = s.yaw + (d2 - 0.5) * 1.2;
    const far = 0.6 + s.size * (1 - (1 - u) ** 2);
    const p = [s.x + Math.sin(turn) * far, y + 1.2 - 0.7 * u + d1 * 0.5, s.z + Math.cos(turn) * far];
    l.ice.put('shard', p, [Math.sin(turn), -0.1, Math.cos(turn)], a * 14, 0.7, 0.3, 1.2, 0);
    if (k % 2) l.storm.dust(p[0], p[1] - 0.3, p[2], 1.6 + u, s.seed + k, u, [0.45, 0.55, 0.66]);
  }
  for (let k = 0; k < 5; k++) {
    const turn = s.yaw + (k / 4 - 0.5) * 0.95;
    const [x, z] = [s.x + Math.sin(turn) * (2.4 + (k % 2) * 2.4), s.z + Math.cos(turn) * (2.4 + (k % 2) * 2.4)];
    l.rime(x, z, 1.4, easedTo(a, 0.1, 0.35), easedTo(a, 1.6, 3), s.seed + k);
  }
};
const longshot: SignShow = (l, s, a) => {
  if (a > 0.6) return;
  const [x, z] = castAhead(s, s.size, 0);
  const to = [x, groundY(x, z) + 1, z];
  const from = [s.x, s.y, s.z];
  const u = span(a, 0, 0.09);
  l.storm.beam(from, partWay(from, to, u), 0.5, HUES.arcane, s.seed, a / 0.5);
  streamer((k) => partWay(from, to, u * k), 6, 0.1, HUES.pale, 1 - a / 0.35);
  for (let k = 1; k < 7; k++) {
    const p = partWay(from, to, k / 7);
    starburst(l, p, 4, 4, 0.35, HUES.star, a - k * 0.012, s.seed + k, 0.5, 2);
  }
  l.glint(from, 2.6, HUES.arcane, 1.6 * flash(a, 0.2));
};
const knuckle: SignShow = (l, s, a) => {
  if (a > 0.3) return;
  l.glint([s.x, s.y, s.z], 1.7, HUES.arcane, 1.5 * flash(a, 0.2));
  starburst(l, [s.x, s.y, s.z], 8, 6, 0.3, HUES.arcane, a, s.seed, 0.35);
};
const guard: SignShow = (l, s, a) => dustWave(l, s.x, s.z, 1.8, 8, a, s.seed, 0.6);
/** Light runs along the way from her scroll into the wounded. */
function grace(l: Loom, s: S, a: number, wide: number): void {
  const from = s.path.slice(0, 3);
  const to = [s.x, s.y, s.z];
  const u = easedTo(a, 0, 0.3);
  const fade = 1 - span(a, 0.45, 0.8);
  const at = (k: number): number[] => {
    const p = partWay(from, to, k);
    return [p[0], p[1] + Math.sin(Math.PI * k) * 1.3, p[2]];
  };
  streamer((k) => at(u * k), 14, wide, HUES.dawn, fade, true);
  for (let k = 0; k < 6; k++) l.glint(at((a * 1.6 + k / 6) % 1), 0.45, HUES.dawn, u * fade);
  const t = a - 0.25;
  if (t <= 0) return;
  for (let k = 0; k < 10; k++) {
    const v = Math.min(1, t * (0.8 + 0.6 * dice(k + s.seed, 601)));
    const turn = k * 2.4 + t * 3;
    l.glint(
      [s.x + Math.cos(turn) * 0.6, s.y - 0.9 + v * 2, s.z + Math.sin(turn) * 0.6],
      0.42,
      HUES.dawn,
      1.3 * (1 - v),
    );
  }
}
const ray: SignShow = (l, s, a) => {
  if (a < 1.2) grace(l, s, a, 0.13);
};
const hymn: SignShow = (l, s, a) => {
  if (a > 1.4) return;
  grace(l, s, a, 0.2);
  const y = groundY(s.x, s.z);
  streamer((u) => [s.x, y + 5.5 * (1 - u), s.z], 5, 0.8, HUES.dawn, 0.4 * Math.sin(Math.PI * Math.min(1, a / 1.2)));
};
export const RANK_SIGNS: Readonly<Record<string, SignShow>> = {
  firering,
  drawn,
  link,
  coldfan,
  longshot,
  knuckle,
  guard,
  ray,
  hymn,
};
