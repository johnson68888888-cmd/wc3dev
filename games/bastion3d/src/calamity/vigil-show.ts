// The white night's last supper: a drop that falls upwards, the court of blood that sets in the sky, its fall at the
// snap of her fingers, and, once she is awake, the second one that comes up to meet it like the other row of teeth.
import { FANGS } from '../data/calamity-crimson.ts';
import { VIGIL } from '../data/calamity-widow.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Omen } from './arena.ts';
import { bloodCrown, bloodSpray, mist, ROSE, shards, thorns } from './blood-kit.ts';
import type { Brood } from './brood.ts';
import { stirred, unit } from './crags.ts';
import { brokeAt, type OmenShow, spent, TAU } from './show-kit.ts';

/** Height of the spires' points while it hangs, how deep they go in, and when it is whole. */
const HANGS = 11;
const DEEP = 3.4;
const SET = [0.42, 1.38] as const;
const soft = (u: number): number => unit(u) ** 2 * (3 - 2 * unit(u));

/** The drop: down, a stop, and up. */
function drop(s: Brood, o: Omen, a: number): void {
  const [x, up, z] = o.path;
  const y0 = up + groundY(x, z);
  const h = a < 0.16 ? y0 - 6 * (a / 0.16) ** 2 : a < 0.32 ? y0 - 6 : y0 - 6 + 60 * (a - 0.32) ** 2;
  const u = soft((a - 0.35) / 0.5);
  if (a < 0.9) {
    const p = [x + (o.x - x) * u, h, z + (o.z - z) * u] as const;
    s.sang.blood.gob(...p, 0, a < 0.32 ? 0 : 20, 0, 1.15, 1);
    s.air.glow(...p, 1.6, ROSE, 0.5);
  }
}
/** Blood leaves the ground, drop by drop, and streams together where the court hangs. */
function risen(s: Brood, o: Omen, a: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const j = o.seed + i * 5;
    const at = 0.18 + 0.85 * dice(j, 1);
    const u = (a - at) / (0.5 + 0.2 * dice(j, 2));
    if (u <= 0 || u >= 1) continue;
    const [turn, far] = [dice(j, 3) * TAU + u * 1.4, o.size * (0.25 + 0.95 * Math.sqrt(dice(j, 4)))];
    const r = far * (1 - 0.55 * u * u);
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    const top = HANGS + 20 * dice(j, 5);
    // it swells on the ground before it lets go
    const y = groundY(o.x, o.z) + (u < 0.25 ? 0.3 : 0.3 + top * ((u - 0.25) / 0.75) ** 2);
    const size = (0.45 + 0.8 * dice(j, 6) ** 2) * unit(u * 5);
    if (i % 3) s.sang.blood.gob(x, y, z, 0, u < 0.25 ? 0 : 26 * u, 0, size, 0.9);
    else if (u > 0.3) s.sang.strand([x, y - 3.5 * u, z], [x, y + 1.5, z], 0.4, j, 0.3);
  }
}
/** Its fall into the ground, `b` seconds after the spires strike. */
function struck(s: Brood, o: Omen, b: number): void {
  if (b <= 0) return;
  camShake(0.09 * Math.exp(-b * 6));
  stirred(s, o.x, o.z, b, 7, 26, o.seed);
  for (let i = 0; i < 9; i++) {
    const turn = (i / 9) * TAU;
    const r = o.size * (i % 2 ? 0.75 : 0.4);
    const [x, z] = [o.x + Math.sin(turn) * r, o.z + Math.cos(turn) * r];
    shards(s, [x, groundY(x, z) + 1, z], b, 7, 11, 2.2, o.seed + i * 41);
    s.hurl(x, z, 0.6, b, 3, 11, 1.7, o.seed + i * 17);
  }
  bloodCrown(s, o.x, o.z, b, o.size * 0.55, 6, o.seed, 5);
  s.sang.spill(o.x, o.z, o.size * 1.25, o.seed, b / 6.5);
}
/** The whole of it bursts at once, `b` seconds after; `power` 1..1.4. */
function bursts(s: Brood, o: Omen, b: number, tall: number, power: number): void {
  if (b <= 0) return;
  camShake(0.08 * power * Math.exp(-b * 5));
  for (let i = 0; i < 14; i++) {
    const j = o.seed + i * 61;
    const [turn, h] = [dice(j, 1) * TAU, tall * (0.1 + 0.85 * dice(j, 2))];
    const r = o.size * 0.55 * (1 - 0.4 * dice(j, 3));
    shards(s, [o.x + Math.sin(turn) * r, o.y + h, o.z + Math.cos(turn) * r], b, 14, 15 * power, 3.4, j);
  }
  bloodCrown(s, o.x, o.z, b, o.size * 0.5, 13 * power, o.seed + 3, 8);
  bloodCrown(s, o.x, o.z, b - 0.07, o.size * 0.85, 8 * power, o.seed + 9, 9);
  for (let i = 0; i < 6; i++) bloodSpray(s, [o.x, o.y + 3 + i * 2.5, o.z], b, 13, 17 * power, 1, o.seed + i * 29);
  mist(s, [o.x, o.y + 3, o.z], b, 22, o.size * 1.5, 3.4, o.seed);
}
/** What was the court comes down as rain. */
function rain(s: Brood, o: Omen, b: number, lasts: number): void {
  if (b <= 0 || b > lasts) return;
  const n = Math.round(130 * unit(b * 2.5) * unit((lasts - b) * 1.3));
  for (let i = 0; i < n; i++) {
    const j = o.seed + i * 3;
    const own = b * (1.25 + 0.3 * dice(j, 1)) + dice(j, 2);
    const k = j + Math.floor(own) * 71;
    const h = 34 * (1 - (own % 1));
    const [turn, far] = [dice(k, 3) * TAU, 17 * Math.sqrt(dice(k, 4))];
    const [x, z] = [o.x + Math.sin(turn) * far, o.z + Math.cos(turn) * far];
    const y = groundY(x, z) + h;
    s.sang.strand([x, y, z], [x, y + 2.6 + 1.6 * dice(k, 5), z], 0.24, k, 0.15);
  }
}
const dim = (a: number, lasts: number): number => unit(a * 2.2) * unit((lasts - a) * 3);
/** The upper row: set, let go, driven in, and gone. `t`: how far it had come when it was cut short. */
function upper(s: Brood, o: Omen, a: number, t: number, cut: boolean, gone: number, ends: number): void {
  const made = soft((t - SET[0]) / (SET[1] - SET[0]));
  const u = unit((t - VIGIL.snap - 0.02) / (VIGIL.lands - VIGIL.snap - 0.02));
  const tip = o.y + HANGS + 0.35 * Math.sin(a * 2) * (1 - u) - (HANGS + DEEP) * u ** 3;
  s.sang.hung.put(o.x, tip, o.z, o.yaw, made, gone, cut ? 0.1 : heatAt(t, ends));
  s.sang.gloom(o.x, o.z, o.size, dim(a, cut ? a - t + 0.3 : VIGIL.lands) * (0.45 + 0.55 * made));
}
const heatAt = (t: number, ends: number): number =>
  0.12 + 0.5 * unit(1 - Math.abs(t - VIGIL.snap) / 0.16) + 0.8 * unit((t - ends + 0.25) / 0.25);
export const vigilShow: OmenShow = (s, o, a) => {
  const awake = o.path[6] > 0;
  const broke = brokeAt(o, a);
  const cut = broke >= 0 && a - broke < VIGIL.snap;
  const t = cut ? a - broke : a;
  const ends = awake ? FANGS.heart : VIGIL.breaks;
  if (t < VIGIL.lands && !cut) {
    drop(s, o, a);
    risen(s, o, a, 150);
  }
  const gone = cut ? unit(broke * 1.6) : unit((a - ends) / 0.3);
  upper(s, o, a, t, cut, gone, ends);
  if (cut) return;
  if (a > VIGIL.snap && a < VIGIL.snap + 0.12) s.air.glow(...handOf(o), 3, ROSE, 1.3);
  struck(s, o, a - VIGIL.lands);
  bursts(s, o, a - ends, s.sang.hung.tall, awake ? 1.35 : 1);
  rain(s, o, a - ends - 0.1, awake ? 3.6 : 2.2);
  if (awake) teeth(s, o, a, gone);
};
const handOf = (o: Omen): [number, number, number] => [o.path[3], o.path[4] + groundY(o.path[3], o.path[5]), o.path[5]];
/** The ground swells and gives way to the lower row. */
function teeth(s: Brood, o: Omen, a: number, gone: number): void {
  const { risen: below } = s.sang;
  const { tall } = below;
  const v = unit((a - VIGIL.lands - 0.12) / (FANGS.bites - VIGIL.lands - 0.12));
  const heat = heatAt(a, FANGS.heart) + 0.2;
  below.put(o.x, o.y - 4 + (tall * 0.62 + 4) * v ** 2, o.z, o.yaw + 0.6, v > 0 ? 1 : 0, gone, heat);
  s.sang.gloom(o.x, o.z, FANGS.r, unit((a - VIGIL.lands) * 8) * unit((FANGS.bites - a) * 12));
  const b = a - FANGS.bites + 0.1;
  if (b <= 0) return;
  camShake(0.1 * Math.exp(-b * 6));
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * TAU + 0.3;
    const [x, z] = [o.x + Math.sin(turn) * FANGS.r * 0.8, o.z + Math.cos(turn) * FANGS.r * 0.8];
    s.hurl(x, z, 0.8, b, 4, 14, 2.2, o.seed + i * 23);
  }
  thorns(s, o.x, o.z, b, { r: FANGS.r, n: 26, long: tall * 0.3, stands: 0.22, lean: -0.35 }, o.seed + 7);
  bloodCrown(s, o.x, o.z, b, FANGS.r * 0.85, 9 * spent(b * 20), o.seed + 21, 3);
}
