// The arbiter's law: feathers of gold and ivory with an edge. They hang behind him as a wheel, stand over the
// condemned, pin them, and come back to him when he has passed. No stone, no current, no fire.
import { dice } from '../fx/dice.ts';
import { type Ink, ribbonPoint } from '../fx/strike-batch.ts';
import { groundY } from '../world/heights.ts';
import { Z } from '../zombies/zombies.ts';
import { on, way } from './aura-kit.ts';
import { out3 } from './blow-show.ts';
import type { Fighter } from './fighter.ts';
import type { Body } from './fighter-view.ts';
import type { Tempest } from './storm.ts';
import { fade, GOLD, type Place3, part, type Show, STARLIGHT } from './tones.ts';
import { type Note, rowOf } from './war.ts';

const LEAF = 1.75;
const WHEEL = 14;
const EDGE: Ink = [2.1, 1.75, 1.05];
const SIDE: Ink = [1.5, 0.75, 0.12];
const BACK = ['Chest', -0.75, 0.35, 0] as const;

/** Place and direction of feather `k` of the wheel behind him. */
function spoke(f: Fighter, hub: Place3, k: number, many: number, spin: number, r: number): [Place3, Place3] {
  const turn = (k / many) * 6.283 + spin;
  const [c, d] = [Math.cos(turn), Math.sin(turn)];
  const way3: Place3 = [-Math.cos(f.yaw) * c, d, Math.sin(f.yaw) * c];
  return [[hub[0] + way3[0] * r, hub[1] + way3[1] * r, hub[2] + way3[2] * r], way3];
}
/** Six ride behind him always; before the verdict the wheel fills to fourteen and turns faster. */
export function judgeAura(s: Tempest, f: Fighter, b: Body): void {
  const hub = on(b, BACK);
  if (f.clip !== 'Skill' || f.t > 2.55) {
    const back = f.clip === 'Skill' ? way(f.t, 2.55, 2.9) : 1;
    for (let k = 0; k < 6; k++) {
      const [p, d] = spoke(f, hub, k, 6, s.time * 0.5, 1.15);
      s.relics.feather.put(p, d, 0, 1.05 * back, 1.05 * back, 0.55);
    }
    return;
  }
  const spin = 0.6 * f.t + 1.6 * f.t ** 3;
  for (let k = 0; k < WHEEL; k++) {
    const born = way(f.t, 0.06 + k * 0.022, 0.2 + k * 0.022);
    if (f.t > 0.55 + k * 0.05) continue;
    const [p, d] = spoke(f, hub, k, WHEEL, spin, 0.9 + 0.75 * born);
    s.relics.feather.put(p, d, 0, LEAF * born, LEAF * born, 0.5 + 1.1 * way(f.t, 0.2, 0.6));
  }
  if (f.t < 1.4) s.glow(...hub, 2.6, GOLD, 0.7 * way(f.t, 0.1, 0.5));
}
/** A thin line drawn with a ruler from `a` to `b`. */
function ruled(s: Tempest, a: Place3, b: Place3, w: number, seed: number, u: number): void {
  s.beam(a, b, w, GOLD, seed, u);
  s.beam(a, b, w * 0.35, STARLIGHT, seed + 1, u);
}
/**
 * One feather: off the wheel, over the condemned, through him into the ground, and back to its master.
 * Path: where it left, when it falls, its number, when it is called back and where he is then.
 */
export const verdict: Show = (s, n, a) => {
  const [fx, fy, fz, falls, k, home, hx, hz] = n.path;
  const i = rowOf(n.size);
  const [x, z] = i < 0 ? [n.x, n.z] : [Z.x[i], Z.z[i]];
  const g = groundY(x, z);
  const lean = 0.3 * (dice(n.seed, 1) - 0.5);
  const foot: Place3 = [x + lean, g + LEAF * 0.42, z - lean];
  const high: Place3 = [x + lean * 2, g + 5.4 + (k % 3) * 0.45, z - lean * 2];
  if (a > home) {
    recall(s, n, a - home, foot, [hx, groundY(hx, hz) + 2, hz]);
    return;
  }
  const out = 1 - (1 - Math.min(1, a / 0.26)) ** 3;
  const drop = Math.min(1, Math.max(0, (a - falls) / 0.07));
  const p = part(part([fx, fy, fz], high, out), foot, drop ** 2);
  // it draws back a hand's breadth before it goes
  p[1] += 0.55 * way(a, falls - 0.22, falls) * (1 - drop);
  const heat = 0.6 + 1.2 * (a / falls) ** 2;
  s.relics.feather.put(
    p,
    [lean * 0.5, -1, -lean * 0.5],
    k,
    LEAF,
    LEAF,
    drop < 1 ? heat : 1.6 * Math.exp((falls - a) * 2) + 0.45,
  );
  // the line it will fall along
  if (out >= 1 && drop < 1) s.beam(p, [foot[0], g, foot[2]], 0.16, GOLD, n.seed, 0.75 - 0.6 * (a / falls));
  const b = a - falls - 0.07;
  if (b <= 0) return;
  if (b < 0.22) ruled(s, [foot[0], g, foot[2]], [high[0], high[1] + 2, high[2]], 0.6 * fade(b, 0.22), n.seed, b / 0.22);
  s.glow(foot[0], g + 0.3, foot[2], 1.8, GOLD, 1.3 * fade(b, 0.15));
  s.ring(x, g, z, 0.2 + 0.4 * out3(b * 12), GOLD, n.seed, b / 0.2);
};
function recall(s: Tempest, n: Note, b: number, from: Place3, to: Place3): void {
  const u = Math.min(1, b / 0.24) ** 1.6;
  if (b > 0.24) return;
  const p = part(from, to, u);
  const d: Place3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  s.relics.feather.put(p, d, b * 30, LEAF, LEAF, 1.8);
  s.beam(part(from, to, u - 0.4), p, 0.3, GOLD, n.seed, 0.3);
}
/** A crescent with a hard edge: gold behind, white before. Path: which side it starts from. */
export const slash: Show = (s, n, a) => {
  if (a > 0.3) return;
  const side = n.path[0];
  const head = Math.min(1, a / 0.06);
  const tail = Math.max(0, (a - 0.04) / 0.24);
  for (const [ink, wide, off] of [
    [SIDE, 0.7, 0.35],
    [EDGE, 0.16, 0],
  ] as const)
    for (let i = 0; i <= 28; i++) {
      const u = tail + (head - tail) * (i / 28);
      const turn = n.yaw + side * (1.45 - 2.9 * u);
      const thick = wide * Math.sin((Math.PI * i) / 28) ** 0.5;
      const r = n.size - off * thick;
      const [c, d] = [Math.sin(turn), Math.cos(turn)];
      ribbonPoint(i === 0, n.x + c * r, n.y + 2.6 - 2 * u, n.z + d * r, c * thick, 0.05, d * thick, ink, fade(a, 0.3));
    }
  // slivers struck off the edge
  for (let i = 0; i < 6; i++) {
    const turn = n.yaw + side * (1.2 - 0.48 * i);
    const r = n.size + 5 * a * (0.5 + dice(n.seed + i, 1));
    const p: Place3 = [n.x + Math.sin(turn) * r, n.y + 2.4 - 0.33 * i, n.z + Math.cos(turn) * r];
    s.glow(...p, 0.28, GOLD, 2.4 * fade(a, 0.3));
  }
};
/** The line he went through: a hair of light, a breath, then it opens from end to end. Path: how late. */
export const parting: Show = (s, n, a) => {
  const [late] = n.path;
  const [dx, dz] = [Math.sin(n.yaw), Math.cos(n.yaw)];
  const y = n.y + 1.3;
  const from: Place3 = [n.x, y, n.z];
  const to: Place3 = [n.x + dx * n.size, y, n.z + dz * n.size];
  const b = a - late;
  if (b < 0) {
    s.beam(from, to, 0.22, STARLIGHT, n.seed, 0.25);
    return;
  }
  if (b < 0.3) ruled(s, from, to, 1.9 * fade(b, 0.3), n.seed, b / 0.3);
  for (let i = 0; i < 12; i++) {
    const c = b - i * 0.012;
    if (c <= 0 || c > 0.5) continue;
    const u = (i + 0.5) / 12;
    const side = i % 2 ? 1 : -1;
    const [x, z] = [n.x + dx * u * n.size, n.z + dz * u * n.size];
    const fly = 4 * out3(c * 7);
    const d: Place3 = [dz * side * 0.7 + dx * 0.3, 0.9, -dx * side * 0.7 + dz * 0.3];
    const p: Place3 = [x + d[0] * fly, groundY(x, z) + 0.6 + d[1] * fly, z + d[2] * fly];
    const size = 0.95 * fade(c, 0.5) ** 0.5;
    s.relics.feather.put(p, d, c * 20, size, size, 1.6);
    if (c < 0.2) s.beam([x, groundY(x, z), z], p, 0.35, GOLD, n.seed + i, c / 0.2);
  }
};
