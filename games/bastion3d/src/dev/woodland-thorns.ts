// The crowned stag's thorn tide. Warning: something burrows out from under him along the exact strip, heaving the soil,
// creepers crawl up out of it and thorn tips tremble in blood where each thicket will stand. Impact: the thorns tear
// out from the near end to the far end and close in a pair of giant antlers. Carry: they stand, bleeding. Aftermath:
// they wither, topple and sink; blood soaks away into torn soil. No fire and no glow anywhere. Every piece comes from
// the cast's age and a hash.
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { THORN_TIDE as TIDE } from '../data/thornwood-lab.ts';
import { dice } from '../fx/cards.ts';
import type { HotRock } from '../fx/hot-rock.ts';
import { groundY } from '../world/heights.ts';
import { EARTH, type Moment, type Rgb, type WoodlandFx } from './woodland-fx.ts';

export const GORE: Rgb = [0.17, 0.005, 0.008];
const LIFE = TIDE.hold + TIDE.sink;
/** How far a tip shows during the warning, share of its height. */
const TIP = 0.24;
const p = new T.Vector3();
const q = new T.Vector3();
const dir = new T.Vector3();
const home = new T.Vector3();
const ahead = new T.Vector3();
const side = new T.Vector3();

/** Overshoot as a thorn drives up: 0 → 1.1 → 1. */
function heave(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return 1 - (1 - u) ** 3 + Math.sin(u * Math.PI) * 0.12;
}

/** One thorn from `pool`, `size` metres tall, at (x, z), `out` 0..1 of it above ground, leaning `lean` towards `yaw`;
 *  as `dead` runs 0..1 it dries, shrivels, topples and sinks. */
export function thorn(
  pool: HotRock,
  x: number,
  z: number,
  size: number,
  out: number,
  yaw: number,
  lean: number,
  dead: number,
  wet: number,
): void {
  if (out <= 0.02 || dead >= 1) return;
  const thin = size * (1 - 0.45 * dead);
  const y = groundY(x, z) - size * (1.08 - out + 0.9 * dead ** 3);
  pool.push(x, y, z, thin, size * (1 - 0.15 * dead), thin, yaw, lean + 0.55 * dead * dead, 0, wet * (1 - dead));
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

export class ThornTide {
  private stamped = -1;
  private cast = -1;

  reset(): void {
    this.stamped = -1;
    this.cast = -1;
  }

  draw(fx: WoodlandFx, m: Moment, root: T.Object3D, chest: T.Object3D): void {
    const age = m.cast - STRIKE_PHASE * m.duration;
    chest.getWorldPosition(home);
    const yaw = root.rotation.y;
    ahead.set(Math.sin(yaw), 0, Math.cos(yaw));
    side.set(ahead.z, 0, -ahead.x);
    if (m.cast < this.cast) this.stamped = -1;
    this.cast = m.cast;
    if (m.jump) this.stamped = age >= 0 ? TIDE.rows : -1;
    for (let row = 0; row < TIDE.rows; row++) {
      this.burrow(fx, m, row, age);
      this.row(fx, m, row, age, yaw);
    }
    this.crown(fx, age, yaw);
  }

  /** Spot `row` of the strip: its distance ahead, a sideways wander and when the wave reaches it. */
  private spot(row: number, out: T.Vector3): number {
    const f = (row + 0.5) / TIDE.rows;
    const off = (dice(row, 11) - 0.5) * TIDE.half * 0.9;
    this.place(TIDE.near + (TIDE.far - TIDE.near) * f, off, out);
    return f * TIDE.wave;
  }

  private place(far: number, off: number, out: T.Vector3) {
    out.copy(home).addScaledVector(ahead, far).addScaledVector(side, off);
    out.y = groundY(out.x, out.z);
  }

  /** Seconds since the burrowing head passed `row`; it runs the strip in the first two thirds of the warning. */
  private passed(row: number, age: number): number {
    return age + TIDE.warn - ((row + 0.5) / TIDE.rows) * TIDE.warn * 0.66;
  }

  /** The head shoves the soil up as it passes, and blood wells up behind it across the whole width. */
  private burrow(fx: WoodlandFx, m: Moment, row: number, age: number) {
    const since = this.passed(row, age);
    if (since < 0 || since > 1.6) return;
    this.spot(row, p);
    if (age < 0) {
      this.place(TIDE.near + ((TIDE.far - TIDE.near) * (row + 0.5)) / TIDE.rows, 0, q);
      fx.ground.strike(q.x, q.z, TIDE.half, 0.72, Math.min(1, m.dt * 6));
    }
    for (let i = 0; i < 4; i++) fx.toss(p, i, row * 13 + 700, since, 1.1, 0.7, 0.3, 0);
    const u = since / 0.9;
    for (let i = 0; i < 2; i++) {
      q.set(p.x + (dice(row, i + 4) - 0.5) * 2.2, p.y + 0.15 + 0.5 * u, p.z + (dice(row, i + 6) - 0.5) * 2.2);
      fx.dust(q, 0.7 + 0.9 * u, row * 2 + i + 50, u, EARTH);
    }
  }

  private row(fx: WoodlandFx, m: Moment, row: number, cast: number, yaw: number) {
    const age = cast - this.spot(row, p);
    if (age >= 0 && row >= this.stamped && !m.jump) {
      fx.ground.strike(p.x, p.z, TIDE.half * 0.9, 1);
      this.stamped = row + 1;
    }
    this.creep(fx, row, age, yaw);
    this.thicket(fx, m, row, age, yaw);
    splatter(fx, p, age, 9, 1.9, 2.2, row * 9 + 40, GORE);
    if (age <= 0) return;
    for (let i = 0; i < 4; i++) fx.toss(p, i, row * 31 + 9, age, 1.6, 1.4, 0.36, 0.22);
    const u = age / 1.1;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + dice(row, i + 60);
      const out = 0.5 + 1.3 * Math.sqrt(u);
      q.set(p.x + Math.cos(a) * out, p.y + 0.25 + 0.7 * u, p.z + Math.sin(a) * out);
      fx.dust(q, 0.9 + 1.4 * u, row * 4 + i + 90, u, EARTH);
    }
  }

  /** Creepers crawl out of the loosened soil behind the burrowing head and lie across the strip; they go down last. */
  private creep(fx: WoodlandFx, row: number, age: number, yaw: number) {
    const u = heave((this.passed(row, age + ((row + 0.5) / TIDE.rows) * TIDE.wave) - 0.1) / 0.45);
    const dead = Math.max(0, age - TIDE.hold - 0.2) / (TIDE.sink - 0.2);
    if (u <= 0.02 || dead >= 1) return;
    for (const s of [-1, 1]) {
      const k = row * 5 + s;
      const size = (1.5 + 1.3 * dice(k, 71)) * (0.45 + 0.55 * u);
      const off = s * TIDE.half * (0.35 + 0.4 * dice(k, 72));
      const x = p.x + side.x * off;
      const z = p.z + side.z * off;
      const y = groundY(x, z) - size * (0.3 * (1 - u) + 0.04 + 0.3 * dead * dead);
      fx.props.creeper.push(x, y, z, size, size, size, yaw + dice(k, 73) * 6.28, 0, 0, (1 - dead) * (1 - 0.4 * u));
    }
  }

  /** Two to four thorns per spot, sizes on a power law, raked forward the way the tide runs; the first is a hooked
   *  arch that claws ahead. Their tips already tremble in the soil during the warning. */
  private thicket(fx: WoodlandFx, m: Moment, row: number, age: number, yaw: number) {
    if (age > LIFE) return;
    const since = this.passed(row, age + ((row + 0.5) / TIDE.rows) * TIDE.wave);
    const count = 2 + Math.floor(dice(row, 21) * 3);
    for (let i = 0; i < count; i++) {
      const k = row * 17 + i;
      const late = 0.05 * i;
      const peek = TIP * Math.min(1, Math.max(0, since - late) / 0.18) * (0.75 + 0.25 * Math.sin(m.t * 38 + k));
      const out = age > late ? Math.max(peek, heave((age - late) / 0.2)) : peek;
      const hook = i === 0;
      const size = hook ? 2.2 + 1.3 * dice(k, 1) : 1.5 + 2.6 * dice(k, 1) ** 2;
      const a = dice(k, 2) * 6.283;
      const r = TIDE.half * 0.62 * Math.sqrt(dice(k, 3));
      const dead = Math.max(0, age - TIDE.hold - 0.3 * dice(k, 6)) / (TIDE.sink - 0.3);
      const turn = yaw + (dice(k, 4) - 0.5) * (hook ? 1.3 : 2.4);
      const lean = hook ? 0.1 * dice(k, 5) : 0.12 + 0.42 * dice(k, 5);
      const pool = hook ? fx.props.arch : fx.props.spire;
      thorn(pool, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, size, out, turn, lean, dead, 1.1 - age * 0.35);
    }
  }

  /** The tide ends in his own mark: two great antlers of thorn that snap together over the far end of the strip. */
  private crown(fx: WoodlandFx, cast: number, yaw: number) {
    const age = cast - TIDE.wave - 0.04;
    if (age <= 0 || age > LIFE) return;
    this.place(TIDE.far - 0.9, 0, p);
    const out = heave(age / 0.26);
    const dead = Math.max(0, age - TIDE.hold) / TIDE.sink;
    const size = TIDE.crown;
    // they come up spread wide and pull in as they lock
    const wide = size * (1.35 - 0.35 * Math.min(1, age / 0.34)) * (1 - 0.2 * dead);
    const y = p.y - size * (1 - out + 0.05 + 0.95 * dead ** 3);
    fx.props.crown.push(p.x, y, p.z, wide, size, size, yaw, 0.08 + 0.3 * dead * dead, 0, 1.1 - age * 0.3);
    splatter(fx, p, age, 26, 3.2, 4.2, 777, GORE);
    for (let i = 0; i < 9; i++) fx.toss(p, i, 811, age, 2.6, 2.2, 0.5, 0.25);
    const u = age / 1.3;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + dice(i, 61);
      const r = 0.8 + 2.2 * Math.sqrt(u);
      q.set(p.x + Math.cos(a) * r, p.y + 0.3 + u, p.z + Math.sin(a) * r);
      fx.dust(q, 1.2 + 1.9 * u, i + 190, u, EARTH);
    }
  }
}
