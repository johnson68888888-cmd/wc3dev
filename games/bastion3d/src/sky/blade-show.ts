// Light with an edge: the arbiter's cuts and hanging blades, and the wolf's seals.
import { type Ink, ribbonPoint } from '../fx/strike-batch.ts';
import { throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { Z } from '../zombies/zombies.ts';
import { out3, plate } from './blow-show.ts';
import { BLUE, fade, type Place3, type Show } from './tones.ts';
import { crawl } from './volt.ts';
import { chest, rowOf } from './war.ts';

const EDGE: Ink = [0.55, 1.05, 2];
const BODY: Ink = [0.12, 0.4, 1.5];
/** A crescent of light swept round (x, z). Path: which side it starts from. */
export const cut: Show = (s, n, a) => {
  if (a > 0.36) return;
  const side = n.path[0];
  const head = Math.min(1, a / 0.075);
  const tail = Math.max(0, (a - 0.05) / 0.3);
  const N = 26;
  for (const [ink, wide, alpha] of [
    [BODY, 1, 0.75],
    [EDGE, 0.34, 1],
  ] as const)
    for (let i = 0; i <= N; i++) {
      const u = tail + (head - tail) * (i / N);
      const turn = n.yaw + side * (1.35 - 2.7 * u);
      const thick = wide * Math.sin((Math.PI * i) / N) ** 0.6 * (0.8 - tail * 0.6);
      const r = n.size * (0.92 + a * 0.5);
      const [c, d] = [Math.sin(turn), Math.cos(turn)];
      const up = n.y + 2.5 - 1.9 * u + 0.4 * tail;
      ribbonPoint(
        i === 0,
        n.x + c * (r - thick * 0.4),
        up,
        n.z + d * (r - thick * 0.4),
        c * thick,
        0.14 * thick,
        d * thick,
        ink,
        alpha * fade(a, 0.36),
      );
    }
  const turn = n.yaw + side * (1.35 - 2.7 * head);
  if (a < 0.12) s.glow(n.x + Math.sin(turn) * n.size, n.y + 0.9, n.z + Math.cos(turn) * n.size, 2.6, BLUE, 1.4);
};
/** A turning mark over a body until its bolt comes. */
export const seal: Show = (s, n, a) => {
  const [until] = n.path;
  const i = rowOf(n.size);
  if (a > until || i < 0) return;
  const [x, z] = [Z.x[i], Z.z[i]];
  const y = groundY(x, z) + chest(i);
  const near = a / until;
  for (let ring = 0; ring < 2; ring++) {
    const r = (ring ? 0.55 : 0.95) * (1.5 - 0.5 * Math.min(1, a * 6)) * (1 - 0.3 * near);
    for (let k = 0; k <= 20; k++) {
      const turn = (k / 20) * 5 + s.time * (ring ? -7 : 4.5) * (1 + near);
      const w = 0.07 * Math.sin((k / 20) * Math.PI);
      ribbonPoint(
        k === 0,
        x + Math.cos(turn) * r,
        y + 0.9 * (ring ? 1 : 0.1) + 0.15 * Math.sin(turn * 2),
        z + Math.sin(turn) * r,
        0,
        w,
        0,
        EDGE,
        0.55 + 0.45 * near,
      );
    }
  }
  crawl(x, y, z, 0.6, s.time, n.seed, 3, 0.4 + 0.6 * near);
};
/** A sword of light, point down: a glowing edge and a bright spine, on two crossed planes, with a guard. */
export function sword(at: Place3, tilt: number, long: number, gone: number, drop: number, a: number, broad = 1): void {
  const spin = (1 - drop) * a * 5;
  for (let plane = 0; plane < 2; plane++) {
    const [c, d] = [Math.cos(spin + plane * 1.571), Math.sin(spin + plane * 1.571)];
    for (const [ink, wide, light] of [
      [BODY, 0.36, 0.7],
      [EDGE, 0.15, 1],
    ] as const)
      for (let i = 0; i < OUTLINE.length; i++) {
        const [u, w] = OUTLINE[i];
        const up = u * long * (1 + (u > 0 ? drop * 1.6 * gone : 0));
        const half = w * wide * gone * broad;
        ribbonPoint(i === 0, at[0] + tilt * u, at[1] + up, at[2], c * half, 0, d * half, ink, light);
      }
  }
}
/** Half widths from the point up to the pommel. */
const OUTLINE: readonly (readonly [number, number])[] = [
  [-1, 0.02],
  [-0.78, 0.62],
  [-0.2, 0.8],
  [0.42, 0.95],
  [0.46, 2.3],
  [0.56, 2.3],
  [0.6, 0.4],
  [0.95, 0.4],
  [1.02, 0.05],
];
/**
 * One of the arbiter's blades: off the wing, over the condemned, down. Path: where it left, when it falls, its number.
 */
export const verdict: Show = (s, n, a) => {
  const [fx, fy, fz, falls, k] = n.path;
  const i = rowOf(n.size);
  const [x, z] = i < 0 ? [n.x, n.z] : [Z.x[i], Z.z[i]];
  const g = groundY(x, z);
  const lean = (k - 7) * 0.12;
  const out = 1 - (1 - Math.min(1, a / 0.3)) ** 3;
  const high = g + 5.6 + (k % 3) * 0.5 + 0.12 * Math.sin(s.time * 5 + k);
  const drop = Math.min(1, Math.max(0, (a - falls) / 0.09)) ** 2;
  const at: Place3 = [
    fx + (x + lean - fx) * out,
    (fy + (high - fy) * out) * (1 - drop) + (g + 1.3) * drop,
    fz + (z - fz) * out,
  ];
  const b = a - falls - 0.09;
  if (b > 0.6) return;
  const long = 1.35;
  const gone = b > 0 ? fade(b, 0.45) : 1;
  const tilt = (1 - drop) * 0.22 * (k % 2 ? 1 : -1);
  if (gone > 0) {
    sword(at, tilt, long, gone, drop, a);
    s.glow(at[0], at[1] + 0.2, at[2], 1.5, BLUE, 0.45 * gone * (1 + a / falls));
  }
  if (b <= 0) return;
  s.ring(x, g, z, 0.4 + 1.8 * out3(b * 9), BLUE, n.seed, b / 0.3);
  s.glow(x, g + 0.5, z, 3, BLUE, 1.2 * fade(b, 0.14));
  plate(s, x + 0.7, z, 0, b, 0.6, n.seed, 0.5);
  plate(s, x - 0.6, z + 0.3, 2.8, b, 0.5, n.seed + 5, 0.5);
  s.fire.stand(x, z, 0);
  throwSparks(s.fire, 0, 0, b, 8, 5, n.seed);
};
