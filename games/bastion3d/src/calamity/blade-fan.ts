// What becomes of the crystal: its splinters do not fall. They stop in the air, spread behind the fallen emperor as a
// fan of black blades, follow him down in two rows along his road, and go to pieces at one sweep of his sword.
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Brood } from './brood.ts';
import { NIGHT_COLD, NIGHT_VIOLET, scatter, stirred, unit } from './crags.ts';
import { NEST, nestSpot } from './nest.ts';

/** Seconds after the nest opens: the crystal bursts, the fan snaps shut, the first blade leaves it, his sweep. */
export const FAN = { from: 1.7, set: 2.35, looses: 4.12, sweeps: 5.55 } as const;
const BLADES = 52;
const FLIGHT = 0.3;
type Way = readonly [number, number, number];
const mixed = (a: Way, b: Way, u: number): Way => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
interface Blade {
  /** Which way it points in the fan, and where its middle is. */
  way: Way;
  slot: Way;
  /** Where its point goes into the ground, and how it stands there. */
  mark: Way;
  stands: Way;
  long: number;
  /** Its turn, 0 the nearest to him. */
  order: number;
}
/** Blade `i` of the fan round (x, y, z). */
function bladeOf(i: number, [x, y, z]: Way): Blade {
  const [s, c] = [Math.sin(NEST.yaw), Math.cos(NEST.yaw)];
  const tier = i % 2;
  const side = i % 4 < 2 ? 1 : -1;
  const pair = i >> 2;
  const n = BLADES / 4;
  // the lowest hang below his hips, the topmost stand over his head
  const turn = side * (0.1 + ((pair + (tier ? 0.5 : 0)) / n) * 2.05);
  const long = (tier ? 13 : 9.5) - 2.6 * (pair / n);
  const far = (tier ? 13.5 : 8.5) + long * 0.3;
  const [out, high] = [Math.sin(turn), Math.cos(turn)];
  const way: Way = [-c * out - s * 0.18, high, s * out - c * 0.18];
  const order = pair + tier * 0.5;
  const [mx, mz] = nestSpot(24 + order * 2.35, side * (6.6 + 4.6 * tier + 0.8 * dice(i, 1)));
  return {
    way,
    slot: [x + way[0] * far, y + way[1] * far, z + way[2] * far],
    mark: [mx, groundY(mx, mz), mz],
    stands: [-c * side * 0.2 - s * 0.12, 1, s * side * 0.2 - c * 0.12],
    long,
    order,
  };
}
/** Until it leaves: flung out turning over, caught, and snapped into its place. */
function hangs(s: Brood, b: Blade, i: number, a: number, from: Way): void {
  const t = a - FAN.from;
  const flung = 1 - Math.exp(-t * 6);
  const snap = unit((a - FAN.set + 0.16 - 0.012 * b.order) / 0.16) ** 3;
  const wild: Way = [
    from[0] + (b.slot[0] - from[0]) * (0.75 + 0.6 * dice(i, 2)) * flung,
    from[1] + (b.slot[1] - from[1]) * (0.75 + 0.6 * dice(i, 3)) * flung,
    from[2] + (b.slot[2] - from[2]) * (0.75 + 0.6 * dice(i, 4)) * flung,
  ];
  const spin = i + 5 * flung;
  const tumbled: Way = [Math.sin(spin), Math.cos(spin * 1.3), Math.sin(spin * 0.7 + 2)];
  const set = a - FAN.set;
  // they breathe with him, and draw back before they go
  const draw = 2.2 * unit((a - FAN.looses + 0.45) / 0.45) ** 2;
  const sway = set > 0 ? 0.25 * Math.sin(a * 2.4 + b.order * 0.5) - 1.3 * Math.exp(-set * 9) * Math.sin(set * 30) : 0;
  const p = mixed(wild, b.slot, snap);
  const at: Way = [p[0] + b.way[0] * (sway + draw), p[1] + b.way[1] * (sway + draw), p[2] + b.way[2] * (sway + draw)];
  const heat = 0.45 + 2.2 * Math.exp(-t * 3) + (set > 0 ? 2.4 * Math.exp(-set * 5) : 0) + 0.5 * draw;
  const long = b.long * (0.45 + 0.55 * snap);
  s.glass.put('shard', at, mixed(tumbled, b.way, snap), i, long, long * 0.5, heat, 0);
}
function falls(s: Brood, b: Blade, i: number, a: number): void {
  const t = a - FAN.looses - b.order * 0.055;
  const breaks = a - FAN.sweeps - b.order * 0.02;
  const { mark, stands, long } = b;
  if (breaks > 0) {
    for (let k = 0; k < 2; k++) {
      const h = long * (0.2 + 0.35 * k);
      const p: Way = [mark[0] + stands[0] * h, mark[1] + h, mark[2] + stands[2] * h];
      scatter(s, p, breaks, { n: 5, speed: 13, size: 3.4, up: 0.6, yaw: NEST.yaw, heat: 3 }, i * 61 + k * 400);
    }
    return;
  }
  const u = unit(t / FLIGHT);
  // its middle ends a third of its length over the ground, its point under it
  const end: Way = [mark[0] + stands[0] * long * 0.3, mark[1] + long * 0.3, mark[2] + stands[2] * long * 0.3];
  const draw = 2.2 * (1 - u);
  const start: Way = [b.slot[0] + b.way[0] * draw, b.slot[1] + b.way[1] * draw, b.slot[2] + b.way[2] * draw];
  const d = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]) || 1;
  const down: Way = [(end[0] - start[0]) / d, (end[1] - start[1]) / d, (end[2] - start[2]) / d];
  const hit = t - FLIGHT;
  if (hit < 0) {
    const p = mixed(start, end, u ** 1.8);
    s.glass.put('shard', p, mixed(b.way, down, unit(u * 4)), i, long * (1 + 0.25 * u), long * 0.45, 1 + 2 * u, 0);
    if (u > 0.15) s.air.jet(p[0], p[1], p[2], -down[0], -down[1], -down[2], 9 * u, 1, NIGHT_VIOLET, i, 0.15);
    return;
  }
  const quiver = 0.1 * Math.exp(-hit * 7) * Math.sin(hit * 75);
  const way: Way = [-stands[0] + quiver, -1, -stands[2] + quiver];
  const strain = unit((a - FAN.sweeps + 0.2) / 0.2);
  s.glass.put('shard', end, way, i, long, long * 0.5, 0.4 + 2.6 * Math.exp(-hit * 4) + 2 * strain, 0);
  if (hit < 1.2) stirred(s, mark[0], mark[2], hit, 1.9, 4, i * 31);
}
/** `a` seconds after the nest opened; (x, y, z) the middle of the crystal. */
export function bladeFan(s: Brood, a: number, at: Way): void {
  if (a < FAN.from || a > FAN.sweeps + 4) return;
  for (let i = 0; i < BLADES; i++) {
    const b = bladeOf(i, at);
    if (a < FAN.looses + b.order * 0.055) hangs(s, b, i, a, at);
    else falls(s, b, i, a);
  }
  const set = a - FAN.set;
  if (set > 0 && set < 0.3) s.air.glow(at[0], at[1], at[2], 13, NIGHT_COLD, 0.8 * (1 - set / 0.3));
  if (set > 0) camShake(0.09 * Math.exp(-set * 7));
  const rain = a - FAN.looses - FLIGHT;
  if (rain > 0 && rain < 0.75) camShake(0.045);
  if (a > FAN.sweeps) camShake(0.12 * Math.exp(-(a - FAN.sweeps) * 5));
}
