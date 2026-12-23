// The solid things of the first form: the rings of his cannon, the blades of his wings, lightning frozen in glass.
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { way } from './aura-kit.ts';
import { out3, plate } from './blow-show.ts';
import type { Tempest } from './storm.ts';
import { BLUE, fade, type Place3, type Show, STARLIGHT } from './tones.ts';

/** `a` turned towards `b`, a unit vector square to it, by `turn` radians. */
const lean = (a: Place3, b: Place3, turn: number): Place3 => {
  const [c, d] = [Math.cos(turn), Math.sin(turn)];
  return [a[0] * c + b[0] * d, a[1] * c + b[1] * d, a[2] * c + b[2] * d];
};
const back = (v: Place3): Place3 => [-v[0], -v[1], -v[2]];
/** One ring standing across `fwd`, `r` metres to its rim. */
export function gunRing(s: Tempest, at: Place3, fwd: Place3, r: number, turn: number, heat: number): void {
  const flat = Math.hypot(fwd[0], fwd[2]) || 1;
  const side: Place3 = [fwd[2] / flat, 0, -fwd[0] / flat];
  const up: Place3 = [-fwd[1] * side[2], fwd[2] * side[0] - fwd[0] * side[2], fwd[1] * side[0]];
  const true1 = up[1] < 0 ? back(up) : up;
  s.relics.ring.pose(at, fwd, lean(true1, side, turn), r * 2, heat);
}
/** A spire of glass out of the ground at (x, z), leaning along `turn`; at `ends` it breaks and is gone. */
export function spire(
  s: Tempest,
  x: number,
  z: number,
  turn: number,
  a: number,
  long: number,
  seed: number,
  ends: number,
): void {
  if (a <= 0 || a > ends + 0.12) return;
  const grow = 1.12 * out3(a * 13) - 0.12 * way(a, 0.1, 0.22);
  const crumble = way(a, ends, ends + 0.12);
  const size = long * grow * (1 - crumble);
  const tilt = 0.22 + 0.35 * dice(seed, 7);
  const dir: Place3 = [Math.cos(turn) * tilt, 1, Math.sin(turn) * tilt];
  const mid = size * 0.42;
  s.relics.spire.put(
    [x + dir[0] * mid, groundY(x, z) + mid, z + dir[2] * mid],
    dir,
    seed,
    size,
    size * (0.85 + 0.3 * dice(seed, 8)),
    0.45 + 2 * Math.exp(-a * 7) + 1.6 * way(a, ends - 0.25, ends),
  );
}
/** The fist of thunder: what it struck stands up as lightning in glass, tallest in the middle. */
export const fulgur: Show = (s, n, a) => {
  s.glow(n.x, n.y + 1, n.z, n.size * 1.1, BLUE, 1.6 * fade(a, 0.16));
  if (a < 0.08) s.fire.field.ring(n.x, n.z, 0, n.size * 0.6, 1, 0, 0.8);
  for (let i = 0; i < 15; i++) {
    const j = n.seed + i;
    const inner = i < 5;
    const turn = i * (inner ? 1.257 : 0.628) + dice(j, 1) * 0.4;
    const far = n.size * (inner ? 0.3 : 0.78) * (0.85 + 0.3 * dice(j, 2));
    const long = (inner ? 3.9 : 2.3) * (0.7 + 0.5 * dice(j, 3));
    const [x, z] = [n.x + Math.cos(turn) * far, n.z + Math.sin(turn) * far];
    spire(s, x, z, turn, a - (inner ? 0 : 0.07), long, j, 1.05 + 0.25 * dice(j, 4));
    if (i % 2) s.dust(x, n.y + 0.6 + a * 1.4, z, 1.7 + a * 2.4, j, 0.08 + a * 0.6);
  }
  for (let i = 0; i < 7; i++)
    plate(s, n.x + Math.cos(i * 0.9) * 2.4, n.z + Math.sin(i * 0.9) * 2.4, i * 0.9, a, 1.1, n.seed + i, 0);
  s.fire.stand(n.x, n.z, 0);
  throwRock(s.fire, 0, 0, a, 14, 0.45, 8, n.seed, 0);
  throwSparks(s.fire, 0, 0, a, 14, 10, n.seed);
};
/** Steel off his wings: a crescent of blades that flies low, mows, and stays standing in the ground. */
export const scythes: Show = (s, n, a) => {
  const run = Math.min(1, a / 0.38);
  const N = 15;
  for (let i = 0; i < N; i++) {
    const j = n.seed + i;
    const v = ((i + 0.5) / N) * 2 - 1;
    const turn = n.yaw + v * 0.98;
    const [c, d] = [Math.sin(turn), Math.cos(turn)];
    const stop = n.size * (0.72 + 0.26 * dice(j, 1)) - 1.6 * v * v;
    const far = 3.5 + (stop - 3.5) * (1 - (1 - run) ** 1.5);
    const [x, z] = [n.x + c * far, n.z + d * far];
    const b = a - 0.38;
    const long = (5 + 1.6 * dice(j, 2)) * Math.min(1, a * 9) * (1 - way(b, 0.95, 1.12));
    if (b < 0) {
      // edge on to its way, whirling
      const whirl = a * 26 + i;
      const flat: Place3 = [Math.cos(whirl), 0.25, Math.sin(whirl)];
      s.relics.blade.put([x, groundY(x, z) + 1.3 + 0.7 * dice(j, 3), z], flat, i, long, long, 1.2);
      s.beam([x - c * 3, n.y + 1.4, z - d * 3], [x, n.y + 1.4, z], 0.5, STARLIGHT, j, 0.35);
      continue;
    }
    const quiver = 0.2 * Math.exp(-b * 7) * Math.sin(b * 70);
    const dir: Place3 = [-c * (0.45 + quiver), 1, -d * (0.45 + quiver)];
    s.relics.blade.put([x, groundY(x, z) + long * 0.38, z], dir, turn, long, long, 0.3 + 1.3 * fade(b, 0.3));
    plate(s, x + c * 0.6, z + d * 0.6, Math.PI / 2 - turn, b, 0.8, j, 0);
  }
};
