// The crowned stag's thorns, shared by his blow and his two skills: how one drives up out of the soil, stands
// bleeding, then dries grey, droops and crumbles from the tip while its flakes fall. Every piece comes from an age and
// a hash. No fire and no glow anywhere.
import * as T from 'three/webgpu';
import { WITHER } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import type { HotRock } from '../fx/hot-rock.ts';
import { groundY } from '../world/heights.ts';
import { EARTH, type Moment, type Rgb, type WoodlandFx } from './woodland-fx.ts';

export const GORE: Rgb = [0.17, 0.005, 0.008];
const ASH: Rgb = [0.1, 0.082, 0.064];
/** `dead` at which the last flake of a withered thorn is gone from the ground. */
export const SPENT = 1.75;
/** How far a tip shows during the warning, share of its height. */
const TIP = 0.24;
const q = new T.Vector3();
const dir = new T.Vector3();
const sag: [number, number, number] = [0, 0, 0];

/** Overshoot as a thorn drives up: 0 → 1.1 → 1. */
export function driveUp(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return 1 - (1 - u) ** 3 + Math.sin(u * Math.PI) * 0.12;
}

/** How dry the wood is, 0..1: the blood on it soaks away first. */
const dryness = (dead: number) => Math.max(0, dead - 0.1) / 0.9;
/** What the thorn material reads: the blood on the wood above 0, how far it has dried and crumbled below 0. */
const coat = (wet: number, dead: number) => (dead < 0.1 ? Math.max(0, wet) * (1 - dead * 10) : -dryness(dead));

/** The next piece stands stiff: it dries and crumbles, but its tip does not droop. */
function stiff(pool: HotRock) {
  sag.fill(0);
  pool.tint(sag);
}

/** One thorn, `size` metres tall, at (x, z), `out` 0..1 of it above ground, leaning `lean` towards `yaw`. As `dead`
 *  runs 0..1 (over `WITHER` seconds) it dries, droops and crumbles from the tip; its flakes lie until `SPENT`. */
export function thorn(
  fx: WoodlandFx,
  piece: 'spire' | 'arch',
  x: number,
  z: number,
  size: number,
  out: number,
  yaw: number,
  lean: number,
  dead: number,
  wet: number,
): void {
  if (out <= 0.02 || dead >= SPENT) return;
  const floor = groundY(x, z);
  if (dead > 0.3) flakes(fx, x, floor, z, size, yaw, dead);
  if (dead >= 1) return;
  const dry = dryness(dead);
  const u = Math.min(1, dry / 0.7);
  const droop = size * u * u * (3 - 2 * u);
  sag[0] = Math.sin(yaw) * droop * 0.36;
  sag[1] = -droop * 0.3;
  sag[2] = Math.cos(yaw) * droop * 0.36;
  const pool = fx.props[piece];
  pool.tint(sag);
  pool.push(x, floor - size * (1.08 - out + 0.12 * dry ** 3), z, size, size, size, yaw, lean, 0, coat(wet, dead));
}

/** What crumbles off a dying thorn: grey splinters from its tip downward, and a breath of dust as the stump goes. */
function flakes(fx: WoodlandFx, x: number, floor: number, z: number, size: number, yaw: number, dead: number) {
  const seed = Math.round(x * 31 + z * 57);
  const n = size < 0.8 ? 1 : 3;
  for (let i = 0; i < n; i++) {
    const s = (i + dice(seed, i + 3)) / n;
    const age = (dead - 0.42 - 0.42 * s) * WITHER;
    if (age <= 0) continue;
    const high = size * 0.85 * (1 - s);
    const fall = 0.3 + 0.32 * Math.sqrt(high);
    const u = Math.min(1, age / fall);
    const a = dice(seed, i + 9) * 6.283;
    const away = 0.12 * size * (1 - s) + 0.35 * u;
    q.set(
      x + Math.sin(yaw) * away + Math.cos(a) * 0.2 * u,
      floor + 0.03 + high * (1 - u * u),
      z + Math.cos(yaw) * away,
    );
    const long = Math.min(0.34, 0.1 + 0.09 * size * dice(seed, i + 12));
    fx.leaf(q, long, 2 * i + 1.5, a + Math.min(age, fall) * 7, Math.max(0, age - fall - 0.25) / 0.6, ASH);
  }
  const u = ((dead - 0.6) * WITHER) / 0.9;
  if (size > 0.8) fx.dust(q.set(x, floor + 0.15 + 0.3 * u, z), size * (0.25 + 0.3 * u), seed, u, EARTH);
}

/** A creeper `size` metres across lying on the soil at (x, z); `u` 0..1 is how far it has crawled out. */
export function creeper(
  fx: WoodlandFx,
  x: number,
  z: number,
  size: number,
  u: number,
  yaw: number,
  dead: number,
  wet: number,
): void {
  if (u <= 0.02 || dead >= 1) return;
  const s = size * (0.45 + 0.55 * u);
  stiff(fx.props.creeper);
  fx.props.creeper.push(x, groundY(x, z) - s * (0.3 * (1 - u) + 0.04), z, s, s, s, yaw, 0, 0, coat(wet, dead));
}

/** One pair of great antlers, `size` metres high, leaning `lean` towards `yaw`. */
export function antlers(
  fx: WoodlandFx,
  at: T.Vector3,
  size: number,
  out: number,
  yaw: number,
  lean: number,
  dead: number,
  wet: number,
): void {
  if (out <= 0.02 || dead >= 1) return;
  const y = groundY(at.x, at.z) - size * (1.05 - out + 0.1 * dead ** 3);
  stiff(fx.props.crown);
  fx.props.crown.push(at.x, y, at.z, size, size, size, yaw, lean + 0.1 * dead * dead, 0, coat(wet, dead));
}

/** Heavy gobs of blood thrown from `at` on arcs: `n` of them, up to `out` m/s sideways and `up` m/s high. */
export function goreGobs(
  fx: WoodlandFx,
  at: T.Vector3,
  age: number,
  n: number,
  out: number,
  up: number,
  k: number,
): void {
  if (age <= 0 || age > 1.6) return;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + dice(i, k);
    const lift = up * (0.4 + 0.6 * dice(i, k + 1));
    const y = at.y + 0.2 + lift * age - 8.5 * age * age;
    if (y < at.y - 0.1) continue;
    const far = out * (0.25 + 0.75 * dice(i, k + 2));
    const vx = Math.cos(a) * far;
    const vz = Math.sin(a) * far;
    const size = 0.12 + 0.34 * dice(i, k + 3) ** 3;
    fx.gore.gob(at.x + vx * age, y, at.z + vz * age, vx, lift - 17 * age, vz, size, 1 - age * 0.5);
  }
}

/** A clump of two to four thorns round (x, z): `since` seconds after the warning reached it and `age` after it broke
 *  out, both below 0 until then. It stands `hold` seconds; `tall` scales it. */
export type Clump = {
  k: number;
  x: number;
  z: number;
  spread: number;
  yaw: number;
  since: number;
  age: number;
  hold: number;
  tall: number;
  /** 0..1: before they strike, how far the thorns have closed inwards into a cage; they whip outwards as they do. */
  cage: number;
};

/** Sizes on a power law, raked towards the clump's yaw; the first thorn is a hooked arch that claws that way. Their
 *  tips already tremble in the soil during the warning. */
export function thicket(fx: WoodlandFx, m: Moment, c: Readonly<Clump>): void {
  if (c.age > c.hold + 0.4 + SPENT * WITHER) return;
  const count = 2 + Math.floor(dice(c.k, 21) * 3);
  for (let i = 0; i < count; i++) {
    const k = c.k * 17 + i;
    const late = 0.05 * i;
    const peek = TIP * Math.min(1, Math.max(0, c.since - late) / 0.18) * (0.75 + 0.25 * Math.sin(m.t * 38 + k));
    const stood = Math.max(peek, c.cage * (0.5 + 0.25 * dice(k, 7)));
    const whip = driveUp((c.age - late) / 0.13);
    const out = Math.max(stood, whip);
    const hook = i === 0;
    const size = c.tall * (hook ? 2.2 + 1.3 * dice(k, 1) : 1.5 + 2.6 * dice(k, 1) ** 2);
    const a = dice(k, 2) * 6.283;
    const r = c.spread * Math.sqrt(dice(k, 3));
    const dead = Math.max(0, c.age - c.hold - 0.4 * dice(k, 6)) / WITHER;
    const turn = c.yaw + (dice(k, 4) - 0.5) * (hook ? 1.3 : 2.4);
    const open = hook ? 0.1 * dice(k, 5) : 0.12 + 0.42 * dice(k, 5);
    const closed = open * (1 - c.cage) - 0.95 * c.cage;
    const lean = closed + (open + 0.2 * c.cage - closed) * whip;
    const piece = hook ? 'arch' : 'spire';
    thorn(fx, piece, c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, size, out, turn, lean, dead, 1.1 - c.age * 0.35);
  }
}

/** Blood thrown from `at` on arcs: `n` beads up to `reach` metres out and `up` metres high, falling to the ground. */
export function splatter(
  fx: WoodlandFx,
  at: T.Vector3,
  age: number,
  n: number,
  reach: number,
  up: number,
  k: number,
  tint: Rgb,
): void {
  if (age <= 0 || age > 1.3) return;
  for (let i = 0; i < n; i++) {
    const a = dice(i, k) * 6.283;
    const out = reach * (0.25 + 0.75 * dice(i, k + 1));
    const rise = Math.sqrt(39.2 * up * (0.3 + 0.7 * dice(i, k + 2)));
    const y = at.y + 0.2 + rise * age - 9.8 * age * age;
    if (y < at.y - 0.05) continue;
    q.set(at.x + Math.cos(a) * out * age, y, at.z + Math.sin(a) * out * age);
    dir.set(Math.cos(a) * out, rise - 19.6 * age, Math.sin(a) * out);
    const speed = dir.length();
    fx.fling(q, dir.divideScalar(speed), 0.03 + 0.06 * dice(i, k + 3) ** 2, 1.2 + speed * 0.4, tint);
  }
}
