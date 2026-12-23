// Lightning as jagged ribbons that jump to a new shape many times a second, with limbs that fork off and die.
import { dice } from '../fx/dice.ts';
import { type Ink, ribbonPoint } from '../fx/strike-batch.ts';
import { camera } from '../render/render.ts';

type P3 = readonly [number, number, number];
/** Colours of the forge's current: the towers' blue, the pale overload, the dragon's gold. */
export const VOLT: Ink = [0.16, 0.55, 1.9];
export const PALE: Ink = [0.7, 1.1, 2];
/** Shapes a second. */
const BEAT = 19;

/** One stroke from `a` to `b`: `wide` metres thick, `rough` metres off its line, `reach` 0..1 of the way grown. */
function stroke(a: P3, b: P3, k: number, wide: number, rough: number, alpha: number, ink: Ink, reach = 1): void {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const d = Math.hypot(dx, dy, dz);
  if (d < 0.05 || alpha < 0.02) return;
  const n = Math.min(22, Math.max(4, Math.ceil(d / 0.75)));
  // across the stroke and across the view
  const [vx, vy, vz] = [camera.position.x - a[0], camera.position.y - a[1], camera.position.z - a[2]];
  let [sx, sy, sz] = [dy * vz - dz * vy, dz * vx - dx * vz, dx * vy - dy * vx];
  const s = Math.hypot(sx, sy, sz) || 1;
  [sx, sy, sz] = [sx / s, sy / s, sz / s];
  for (let i = 0; i <= n; i++) {
    const u = Math.min(reach, i / n);
    const slack = Math.min(1, 5 * u * (1 - u)) * rough;
    const [o, p] = [(dice(i + k * 57, 201) - 0.5) * 2 * slack, (dice(i + k * 57, 202) - 0.5) * 1.4 * slack];
    const w = wide * (0.65 + 0.7 * dice(i + k * 57, 203)) * (u >= reach && reach < 1 ? 0.2 : 1);
    ribbonPoint(
      i === 0,
      a[0] + dx * u + sx * o,
      a[1] + dy * u + sy * o + p,
      a[2] + dz * u + sz * o,
      sx * w,
      sy * w,
      sz * w,
      ink,
      alpha,
    );
    if (u >= reach) break;
  }
}
/** A bolt of `power` (1: a tower's) from `a` to `b` at time `t`; limbs fork off a strong one. */
export function voltArc(
  a: P3,
  b: P3,
  t: number,
  seed: number,
  power: number,
  alpha: number,
  ink: Ink = VOLT,
  reach = 1,
): void {
  if (alpha <= 0.02) return;
  const k = Math.floor(t * BEAT) * 31 + seed;
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const rough = Math.min(1.5, d * 0.09) * (0.7 + 0.3 * power);
  stroke(a, b, k, 0.17 * power, rough, alpha, ink, reach);
  stroke(a, b, k + 5, 0.06 * power, rough * 1.5, alpha * 0.75, ink, reach);
  if (power < 0.7) return;
  for (let i = 0; i < 3 + power * 2; i++) {
    const u = 0.15 + 0.75 * dice(k + i, 211);
    if (u > reach) continue;
    const from: P3 = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    const far = d * (0.12 + 0.2 * dice(k + i, 212));
    const turn = dice(k + i, 213) * 6.283;
    const to: P3 = [from[0] + Math.cos(turn) * far, from[1] - far * dice(k + i, 214), from[2] + Math.sin(turn) * far];
    stroke(from, to, k + 9 + i, 0.05 * power, rough * 0.6, alpha * 0.6, ink);
  }
}
/** Short arcs crawling over a body `r` metres round (x, y, z). */
export function crawl(
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  seed: number,
  n: number,
  alpha: number,
  ink: Ink = VOLT,
): void {
  const k = Math.floor(t * 13) * 17 + seed;
  for (let i = 0; i < n; i++) {
    if (dice(k + i, 221) > 0.62) continue;
    const [a, b] = [dice(k + i, 222) * 6.283, dice(k + i, 223) * 3 - 1.5];
    const c = a + 0.5 + dice(k + i, 224) * 1.1;
    const e = b + (dice(k + i, 225) - 0.5) * 1.6;
    const on = (p: number, q: number): P3 => [
      x + Math.cos(p) * Math.cos(q) * r,
      y + Math.sin(q) * r,
      z + Math.sin(p) * Math.cos(q) * r,
    ];
    stroke(on(a, b), on(c, e), k + i * 3, 0.045 + r * 0.012, r * 0.28, alpha, ink);
  }
}
