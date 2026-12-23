// What the light on the emperor's body is made of: points on his bones, trails, gathering motes, held beams.
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import type { Emperor } from './emperor.ts';
import type { Body } from './fighter-view.ts';
import type { Tempest } from './storm.ts';
import { AMBER, BLUE, type Place3 } from './tones.ts';
import { crawl } from './volt.ts';

// The light the emperor himself carries: his heart, what he gathers before a move, the beams he holds, the trails of
// his wings and claws. What a move does to the field is drawn by its notes.

type Anchor = readonly [bone: string, x: number, y: number, z: number];
/** Points on the body, in their bones' axes (m). */
export const CORE_AT = { J2: ['Chest', 1.6, 0.55, 0.03], J3: ['Chest', 1.37, 0.76, -0.01] } as const;
export const MAW = { J2: ['Head', 0.87, -1.07, -0.54], J3: ['Head', 0.68, -0.9, -0.53] } as const;
export const TIPS = {
  J2: [
    ['WingR2', -0.4, -6.4, 3.1],
    ['WingL2', -0.4, -6.4, -3.1],
  ],
  J3: [
    ['WingR2', -0.15, 1.9, 2.8],
    ['LowR2', -0.15, -2.4, 2.5],
    ['LowL2', 0.08, -2.4, -2.6],
    ['WingL2', 0, 1.9, -2.9],
  ],
} as const;
export const HANDS = [
  ['HandR', 0.3, -0.4, 0],
  ['HandL', 0.3, -0.4, 0],
] as const;
const WHITE = [1.5, 1.75, 2.1] as const;

const spare = new T.Vector3();
export const on = (b: Body, [bone, x, y, z]: Anchor): Place3 => {
  const p = b.bone(bone).localToWorld(spare.set(x, y, z));
  return [p.x, p.y, p.z];
};
const clip01 = (u: number) => Math.min(1, Math.max(0, u));
/** 0..1 while `t` goes from `a` to `b`. */
export const way = (t: number, a: number, b: number): number => clip01((t - a) / (b - a));

/** Where a point has just been. */
interface Past {
  readonly at: (readonly [number, number, number, number])[];
}
const pasts = new WeakMap<Body, Map<string, Past>>();
/** Light left in the air by a moving point: `life` seconds of its path. */
export function lightTrail(
  s: Tempest,
  b: Body,
  key: string,
  p: Place3,
  wide: number,
  power: number,
  life = 0.16,
): void {
  let all = pasts.get(b);
  if (!all) {
    all = new Map();
    pasts.set(b, all);
  }
  const past = all.get(key) ?? { at: [] };
  all.set(key, past);
  const { at } = past;
  const last = at[at.length - 1];
  if (last && s.time < last[3]) at.length = 0;
  while (at.length && s.time - at[0][3] > life) at.shift();
  if (power > 0) {
    let to: readonly number[] = p;
    for (let i = at.length - 1; i >= 0; i--) {
      const old = (s.time - at[i][3]) / life;
      s.beam(at[i], to, wide * (1.15 - old), BLUE, i, 0.1 + 0.85 * old * (2 - Math.min(1, power)));
      to = at[i];
    }
  }
  if (!last || s.time > last[3]) at.push([...p, s.time]);
}
/** Light and dust drawn to `p` from `r` metres round it. */
export function gather(s: Tempest, p: Place3, r: number, u: number, n: number, size = 1): void {
  if (u <= 0) return;
  for (let i = 0; i < n; i++) {
    const v = (s.time * (0.7 + 1.5 * u) + dice(i, 1)) % 1;
    const turn = i * 2.4 + v * 2.2;
    const far = (1 - v) ** 1.5 * r * (0.55 + 0.45 * dice(i, 2));
    const lift = (dice(i, 3) - 0.45) * far * 1.1;
    const y = Math.max(groundY(p[0], p[2]) + 0.15, p[1] + lift);
    s.glow(p[0] + Math.cos(turn) * far, y, p[2] + Math.sin(turn) * far, (0.3 + 0.35 * v) * size, BLUE, 1.6 * v * u);
  }
  s.glow(...p, (1.6 + 4 * u * u) * size, BLUE, 0.35 + 1.1 * u * u);
  crawl(...p, (0.6 + 0.8 * u) * size, s.time, 5, Math.round(3 + 7 * u), 0.3 + 0.7 * u);
}
/** A held shaft: its glow, its white core, and the light it throws at both ends. */
export function shaft(s: Tempest, from: Place3, to: Place3, w: number, power: number): void {
  const beat = 1 + 0.1 * Math.sin(s.time * 62);
  const u = 0.05 + 0.9 * (1 - power);
  s.beam(from, to, w * beat, BLUE, 3, u);
  s.beam(from, to, w * 0.46, WHITE, 7, u);
  s.beam(from, to, w * 0.7 * beat, AMBER, 11, Math.min(0.98, u + 0.4));
  s.glow(...from, w * 1.5 * beat, BLUE, 1.2 * power);
  s.glow(...to, w * 1.7 * beat, BLUE, 1.2 * power);
}
export const out = (f: Emperor, p: Place3, d: number, yaw = f.yaw, y = p[1]): Place3 => [
  p[0] + Math.sin(yaw) * d,
  y,
  p[2] + Math.cos(yaw) * d,
];
export type Aura = (s: Tempest, f: Emperor, b: Body) => void;
