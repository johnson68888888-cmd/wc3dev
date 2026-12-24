// Where a figure has just been: what comes off it stays behind in the air instead of sliding along, a ribbon tied to it
// streams after it, and its steps mark the ground.
import { dice } from '../fx/dice.ts';
import type { Mage } from './mage.ts';
import type { MageBody } from './mage-view.ts';

export type At = [number, number, number];
interface Was {
  t: number;
  p: At;
}
interface Step extends Was {
  yaw: number;
  seed: number;
}
interface Past {
  roots: Was[];
  tails: Map<string, Was[]>;
  steps: Step[];
}
/** What one figure's effects are drawn from this frame. */
export interface Worn {
  readonly m: Mage;
  readonly b: MageBody;
  readonly t: number;
  readonly now: number;
  /** 0..1: how much of it there is; it goes out with her. */
  readonly on: number;
  /** 1 at rest, up to about 2 as a spell gathers. */
  readonly surge: number;
}
const KEEP = 2;
const pasts = new WeakMap<Mage, Past>();
const pastOf = (m: Mage): Past => {
  const own = pasts.get(m) ?? { roots: [], tails: new Map(), steps: [] };
  pasts.set(m, own);
  return own;
};
/** Adds `p` to the end; a leap or a clock set back begins anew. */
function remember(list: Was[], p: At, now: number): void {
  const last = list[list.length - 1];
  if (last && (now < last.t || Math.hypot(p[0] - last.p[0], p[2] - last.p[2]) > 2.5)) list.length = 0;
  if (last && now - last.t < 0.015 && list.length) return;
  list.push({ t: now, p });
  while (list.length > 2 && now - list[1].t > KEEP) list.shift();
}
function sample(list: readonly Was[], t: number): At {
  let k = list.length - 1;
  while (k > 0 && list[k].t > t) k--;
  const [a, b] = [list[k], list[Math.min(k + 1, list.length - 1)]];
  const u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
  return [a.p[0] + (b.p[0] - a.p[0]) * u, a.p[1] + (b.p[1] - a.p[1]) * u, a.p[2] + (b.p[2] - a.p[2]) * u];
}
/** Once a frame before anything else is drawn off it. */
export function follow({ m, b, now }: Worn): void {
  const { x, y, z } = b.root.position;
  remember(pastOf(m).roots, [x, y, z], now);
}
/** How far from here it stood `age` seconds ago. */
export function lagOf({ m, b, now }: Worn, age: number): At {
  const { roots } = pastOf(m);
  if (!roots.length) return [0, 0, 0];
  const p = sample(roots, now - age);
  const { x, y, z } = b.root.position;
  return [p[0] - x, p[1] - y, p[2] - z];
}
/** Points along a ribbon tied to `p`: 0 its far end `long` seconds back, 1 at `p`. `blow`: metres a second it is
 *  carried off, so it streams even from one who stands still. */
export function tail(w: Worn, key: string, p: At, long: number, blow: At, sway: number): (u: number) => At {
  const { tails } = pastOf(w.m);
  const list = tails.get(key) ?? [];
  tails.set(key, list);
  remember(list, p, w.now);
  const born = list[0].t;
  return (u) => {
    const age = (1 - u) * long;
    const q = sample(list, Math.max(born, w.now - age));
    const wave = Math.sin(w.now * 3.1 - age * 5.5 + key.length) * sway * age;
    return [
      q[0] + blow[0] * age + blow[2] * wave,
      q[1] + blow[1] * age + wave * 0.6,
      q[2] + blow[2] * age - blow[0] * wave,
    ];
  };
}
/** Marks left every `gap` metres it has gone, each up to `lasts` seconds after it was left. */
export function steps(w: Worn, gap: number, lasts: number, draw: (s: Step, age: number) => void): void {
  const own = pastOf(w.m).steps;
  const { x, y, z } = w.b.root.position;
  const last = own[own.length - 1];
  if (last && w.now < last.t) own.length = 0;
  if (!own.length || Math.hypot(x - last.p[0], z - last.p[2]) > gap)
    own.push({ t: w.now, p: [x, y, z], yaw: w.m.yaw, seed: (last?.seed ?? w.m.who) + 1 });
  // the mark under it lasts as long as it stands there
  else last.t = Math.max(last.t, w.now - lasts * 0.45);
  while (own.length > 1 && w.now - own[0].t > lasts) own.shift();
  for (const s of own) draw(s, w.now - s.t);
}
/** `n` motes that leave `from` one after another and live `life` seconds in the air behind it. */
export function motes(
  w: Worn,
  from: readonly At[],
  n: number,
  life: number,
  seed: number,
  draw: (p: At, u: number, d: number) => void,
): void {
  for (let k = 0; k < n; k++) {
    const c = w.now / life + dice(k + seed, 641);
    const [turn, u] = [Math.floor(c), c % 1];
    const own = turn * 13 + k + seed;
    const p = from[Math.floor(dice(own, 642) * from.length)];
    const off = lagOf(w, u * life);
    const [dx, dz] = [dice(own, 643) - 0.5, dice(own, 644) - 0.5];
    draw([p[0] + off[0] + dx * (0.2 + u), p[1] + off[1], p[2] + off[2] + dz * (0.2 + u)], u, dice(own, 645));
  }
}
/** The way loose fire leans on it: up and back, more so the faster it goes. */
export function lean(w: Worn, up: number, back: number): At {
  const [x, , z] = lagOf(w, 0.25);
  const [vx, vz] = [x * 1.6 - Math.sin(w.m.yaw) * back, z * 1.6 - Math.cos(w.m.yaw) * back];
  const d = Math.hypot(vx, up, vz) || 1;
  return [vx / d, up / d, vz / d];
}
