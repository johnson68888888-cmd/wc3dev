// How squarely a ray meets a body: a box as long, wide and high as it stands, turned the way it faces.
import type { BodyShape } from '../data/body-shape.ts';
import type { Ray } from './ray-box.ts';

/** A body as it stands: where, which way, and `k` times its shape. */
export interface StandingBody {
  x: number;
  y: number;
  z: number;
  yaw: number;
  k: number;
  shape: BodyShape;
}

/** How far from the middle of the body the ray passes: 0 through it, 1 along its side, more beside it. No half of the
 *  body counts as less than `least` metres. */
export function bodyRatio(r: Ray, b: StandingBody, least: number): number {
  const [tail, head, side, low, top] = b.shape;
  const [si, co] = [Math.sin(b.yaw), Math.cos(b.yaw)];
  const ahead = ((head - tail) / 2) * b.k;
  const [ox, oz] = [r.x - b.x - si * ahead, r.z - b.z - co * ahead];
  const half = [((head + tail) / 2) * b.k, ((top - low) / 2) * b.k, side * b.k].map((h) => Math.max(h, least));
  const from = [ox * si + oz * co, r.y - b.y - ((top + low) / 2) * b.k, ox * co - oz * si].map((v, i) => v / half[i]);
  const way = [r.dx * si + r.dz * co, r.dy, r.dx * co - r.dz * si].map((v, i) => v / half[i]);
  let best = Number.POSITIVE_INFINITY;
  // the greatest of three distances, each a straight line in t on either side of its zero: least where two of them meet
  const look = (t: number): void => {
    if (t > 0 && t < Number.POSITIVE_INFINITY)
      best = Math.min(best, Math.max(...from.map((v, i) => Math.abs(v + t * way[i]))));
  };
  for (let i = 0; i < 3; i++) {
    look(-from[i] / way[i]);
    for (let j = 0; j < i; j++) {
      look((from[j] - from[i]) / (way[i] - way[j]));
      look(-(from[j] + from[i]) / (way[i] + way[j]));
    }
  }
  return best;
}
