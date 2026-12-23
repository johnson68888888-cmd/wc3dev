// Light with an edge: the arbiter's cuts and hanging blades, and the wolf's seals.
import { type Ink, ribbonPoint } from '../fx/strike-batch.ts';
import { groundY } from '../world/heights.ts';
import { Z } from '../zombies/zombies.ts';
import { BLUE, fade, type Show } from './tones.ts';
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
