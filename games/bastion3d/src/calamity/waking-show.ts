// How the fallen emperor wakes: over the sword he holds up a sun is gathered out of the air. It comes down on him and
// swallows him whole, all of it is pressed into the blade, and the eclipsed god tries that blade once.
import { GROWN } from '../data/calamity-eclipse.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { type Brood, CLOD } from './brood.ts';
import { CORONA, coronaRing, from, unit } from './crags.ts';
import { brokeAt, dustWall, type OmenShow, plates, TAU } from './show-kit.ts';
import { gathered } from './sun-show.ts';

/** Seconds: the sun is whole, it falls, it has swallowed him, it begins to go into the sword, it is in. */
const SUN = { from: 0.65, whole: 1.75, falls: 1.95, shut: 2.28, gives: 2.62, gone: 2.95 } as const;
const HIGH = 36;
const within = (t: number, a: number, b: number): number => unit((t - a) / (b - a));

/** Clods of earth lift off the ground round him and turn with the sun. */
function lifted(s: Brood, o: Omen, a: number): void {
  for (let i = 0; i < 44; i++) {
    const t = a - 0.5 - 0.7 * dice(i, 1);
    const falls = unit((a - SUN.falls) / 0.3);
    if (t <= 0 || falls >= 1) continue;
    const r = 5 + 10 * dice(i, 2);
    const turn = dice(i, 3) * TAU + 0.5 * t * t;
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const long = 0.6 + 1.6 * dice(i, 4) ** 2;
    const high = (2 + 12 * dice(i, 5)) * unit(t / 1.2) ** 1.6 * (1 - falls ** 2);
    const spin = t * 2 + i;
    const way = [Math.sin(spin), Math.cos(spin), Math.cos(i)];
    s.air.relics.block.put([x, groundY(x, z) + high, z], way, i, long, long * 0.8, 0);
    if (i % 3 === 0) s.dust(x, groundY(x, z) + 0.5 + high * 0.4, z, 1.6, i, 0.15 + 0.7 * unit(t / 1.4), CLOD);
  }
}
export const shroudShow: OmenShow = (s, o, a) => {
  const cut = brokeAt(o, a);
  if (a > SUN.gone || a < 0.3 || cut > 0.4) return;
  const grown = 8.5 * within(a, SUN.from, SUN.whole) ** 1.3;
  const down = within(a, SUN.falls, SUN.shut) ** 2.2;
  const shut = within(a, SUN.falls, SUN.shut);
  const gives = within(a, SUN.gives, SUN.gone);
  const [bx, bz] = from(o, 1.6 * gives, 0);
  // swallowing him it is as high as he is with the sword over his head; then it runs up into the blade
  const whole = grown + 4.2 * shut;
  const r = whole * (1 - gives ** 0.7) * (cut >= 0 ? 1 - cut / 0.4 : 1);
  const y = o.y + HIGH + (11.5 - HIGH) * down + 15 * gives;
  const throb = 1 + 0.012 * Math.sin(a * 34) * (1 + 2 * shut);
  s.sun.show(bx, y, bz, r * throb, o.yaw, 0.95 + 0.3 * shut + 0.4 * gives);
  if (a < SUN.falls) gathered(s, [o.x, y, o.z], a, grown);
  lifted(s, o, a);
  camShake(0.02 + 0.05 * within(a, SUN.from, SUN.falls));
  const hit = a - SUN.shut;
  if (hit <= 0 || cut >= 0) return;
  dustWall(s, o.x, o.z, 9, 12, hit, 46, 2.6, o.seed);
  plates(s, o.x, o.z, 11, hit, 20, 3, o.seed);
  coronaRing(s, o.x, o.z, hit, { r: 11, high: 7, out: 4 }, o.seed);
  camShake(0.2 * Math.exp(-hit * 5));
};
/** Seconds after the sun lets go of him at which he strikes. */
const TRIES = 0.68;
/** The blade tried: a ring of fire off its edge all the way round him. */
export const ariseShow: OmenShow = (s, o, a) => {
  if (a > 3) return;
  const [bx, bz] = from(o, 1.6, 0);
  if (a < 0.55) s.air.glow(bx, o.y + 26, bz, 6, CORONA, 0.9 * (1 - a / 0.55));
  const b = a - TRIES;
  if (b <= 0) return;
  const u = 1 - Math.exp(-b * 5);
  const left = unit(1 - (b - 0.22) / 0.3);
  if (left > 0)
    for (let k = 0; k < 5; k++) {
      const turn = o.yaw + (k / 5) * TAU;
      const d = 5 + 13 * u;
      const p = [o.x + Math.sin(turn) * d, o.y + 6 * GROWN - 3 * u, o.z + Math.cos(turn) * d] as const;
      s.sunFire.slash(p, turn, 0.1, d * 0.78, d * 0.62, left, 1.15, k * 7);
    }
  for (let k = 0; k < 3; k++)
    coronaRing(s, o.x, o.z, b - 0.07 * k, { r: 5 + 4.5 * k, high: 9 - 1.5 * k, out: 4 }, o.seed + k * 37);
  dustWall(s, o.x, o.z, 5, 15, b, 54, 2.7, o.seed);
  plates(s, o.x, o.z, 9, b, 18, 3, o.seed + 9);
  s.hurl(o.x, o.z, 5, b, 28, 17, 1.7, o.seed);
  camShake(0.22 * Math.exp(-b * 4));
};
