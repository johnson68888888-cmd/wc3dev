// The ground under his one sword: both sides of the cut heave up in ranks that run outwards, the gap stands open on the
// night, erupts from his feet to its far end, and claps shut.
import { VERDICT } from '../data/sky-boss.ts';
import { dice } from '../fx/dice.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { groundY } from '../world/heights.ts';
import { way } from './aura-kit.ts';
import { out3 } from './blow-show.ts';
import { crustPlate } from './slab.ts';
import type { Tempest } from './storm.ts';
import { BLUE, fade, type Show, STARLIGHT } from './tones.ts';
import type { Note } from './war.ts';

/** Metres from the middle of the cut, plates along one side, size, and how much later each rank goes up. */
const RANKS = [
  [3.9, 12, 4.6, 0],
  [6.4, 10, 3.8, 0.07],
  [8.8, 8, 2.6, 0.14],
] as const;
const EIGHT = 8;
interface Cut {
  readonly n: Note;
  readonly yaw: number;
  /** Seconds since the sword went through here. */
  readonly a: number;
  readonly key: number;
}
/** (x, z) of `u` -1..1 along the cut, `off` metres to its side. */
const spot = ({ n, yaw }: Cut, u: number, off: number): [x: number, z: number] => {
  const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
  const l = u * n.size * 0.5;
  return [n.x + dx * l + dz * off, n.z + dz * l - dx * off];
};
/** The sides, thrown over like turf: the rank at the lip highest. */
function ranks(s: Tempest, cut: Cut): void {
  const { n, a, yaw, key } = cut;
  for (const [k, [off, many, big, late]] of RANKS.entries())
    for (let i = 0; i < many * 2; i++) {
      const side = i % 2 ? 1 : -1;
      const j = n.seed + key + k * 53 + i;
      const u = (((i >> 1) + 0.3 + 0.4 * dice(j, 1)) / many) * 2 - 1;
      const taper = 1 - 0.55 * Math.abs(u) ** 3;
      const [x, z] = spot(cut, u, side * off * (0.75 + 0.25 * taper) + 2 * (dice(j, 2) - 0.5));
      const b = a - late - 0.045 * (u + 1);
      const stands = VERDICT.shuts - late - 0.2 + 0.25 * dice(j, 3);
      const turn = Math.atan2(-Math.sin(yaw) * side, Math.cos(yaw) * side) + 1.5 * (dice(j, 5) - 0.5);
      crustPlate(s, x, z, turn, b, big * taper * (0.4 + 0.95 * dice(j, 4) ** 1.3), j, stands);
      if (i % 2 === k % 2 && b > 0) s.dust(x, groundY(x, z) + 0.8 + b * 1.6, z, 2.4 + b * 3, j, 0.06 + b * 0.55);
    }
}
/** The night comes up out of it: at the stroke along the whole cut, later in eight great bursts one after another. */
function eruptions(s: Tempest, cut: Cut): void {
  const { n, a, yaw, key } = cut;
  const wall = { yaw, seed: n.seed + key };
  s.surge.curtain({
    ...wall,
    x: n.x,
    z: n.z,
    rx: 0.9,
    rz: n.size * 0.48,
    high: 4.2,
    out: 1.5,
    age: a,
    rise: 0.08,
    hang: 0.06,
    fall: 0.3,
    run: 0.1,
  });
  for (let i = 0; i < EIGHT; i++) {
    const j = n.seed + key + i * 17;
    const b = a - VERDICT.bursts - i * 0.065;
    if (b < 0 || b > 1.3) continue;
    const [x, z] = spot(cut, ((i + 0.5) / EIGHT) * 2 - 1, 0);
    const high = 8.5 + 4.5 * dice(j, 1);
    s.surge.curtain({
      ...wall,
      x,
      z,
      rx: 1.5,
      rz: 2.3,
      high,
      out: 3.1,
      age: b,
      rise: 0.11,
      hang: 0.16,
      fall: 0.5,
      run: 0,
      seed: j,
    });
    s.glow(x, n.y + 2, z, 9, BLUE, 1.4 * fade(b, 0.28));
    if (b < 0.09) s.fire.field.ring(x, z, 0, 3.4, 1, 0, 1, 1);
    s.fire.stand(x, z, 0);
    throwRock(s.fire, 0, 0, b, 9, 0.7, 14, j, 0);
    throwSparks(s.fire, 0, 0, b, 9, 15, j);
    for (let k = 0; k < 3; k++)
      s.dust(x + 2 * (dice(j, k) - 0.5), n.y + 1.5 + b * 5, z, 2.6 + b * 4, j + k, 0.12 + b * 0.7);
  }
}
/** Shut: dirt is squeezed out of the whole seam to both sides. */
function clap(s: Tempest, cut: Cut): void {
  const c = cut.a - VERDICT.shuts;
  if (c < 0 || c > 1) return;
  for (let i = 0; i < 30; i++) {
    const off = (i % 2 ? 1 : -1) * (0.8 + 8 * out3(c * 2.4));
    const [x, z] = spot(cut, ((i >> 1) + 0.5) / 7.5 - 1, off);
    s.dust(x, groundY(x, z) + 0.8 + c * 1.6, z, 2.6 + c * 4, i + cut.key, 0.04 + c * 0.85);
  }
}
function split(s: Tempest, cut: Cut): void {
  if (cut.a <= 0) return;
  ranks(s, cut);
  eruptions(s, cut);
  clap(s, cut);
}
/** Path: 1 when a second cut crosses it. */
export const cleft: Show = (s, n, a) => {
  const [crossed] = n.path;
  const shut = way(a, VERDICT.shuts - 0.12, VERDICT.shuts) ** 2;
  const half = 3.6 * out3(a * 9) * (1 - shut);
  const heat = 0.55 + 1.4 * fade(a, 0.4) + 0.8 * way(a, VERDICT.bursts - 0.25, VERDICT.bursts) + 1.2 * shut;
  s.cosmos.chasm(n.x, n.z, n.yaw, n.size, half, heat, crossed > 0 && a > 0.2);
  split(s, { n, yaw: n.yaw, a, key: 0 });
  if (crossed) split(s, { n, yaw: n.yaw + Math.PI / 2, a: a - 0.2, key: 97 });
  if (a < 0.2) {
    const flat = { n, yaw: n.yaw, a, key: 0 };
    const [p, q] = [spot(flat, -1, 0), spot(flat, 1, 0)];
    s.beam([p[0], n.y + 0.8, p[1]], [q[0], n.y + 0.8, q[1]], 3.4 * fade(a, 0.2), STARLIGHT, n.seed, a / 0.2);
  }
};
