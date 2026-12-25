// The stage of all the court's water: curtains and gobs with a body, spray, mist and light on cards, stones, and the
// wet ground. Everything is placed anew each frame from the age of its cast.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { airInk } from '../fx/air-ink.ts';
import { type CardPool, faceCamera } from '../fx/cards.ts';
import { dice } from '../fx/dice.ts';
import { HeatField } from '../fx/heat-field.ts';
import { HotRock } from '../fx/hot-rock.ts';
import { Melt } from '../fx/melt.ts';
import { type Ink, ribbonPoint } from '../fx/strike-batch.ts';
import { PULL } from '../fx/thrown.ts';
import { camera } from '../render/render.ts';
import { groundY } from '../world/heights.ts';
import { seaBody } from './water-body.ts';
import { WetGround } from './wet-ground.ts';

export type Hue = readonly [number, number, number];
export const SPUME: Hue = [0.42, 0.49, 0.5];
export const LUME: Hue = [0.05, 0.34, 0.38];
export const RED: Hue = [0.42, 0.045, 0.075];
export const ARC: Hue = [0.9, 0.12, 0.2];
export const BALM: Hue = [0.07, 0.4, 0.24];
/** Seconds foam, damp and running water take to fall to a third. */
const DRY = [0.8, 6.5, 2] as const;

export class Spray {
  readonly group = new T.Group();
  readonly time = uniform(0);
  readonly field = new HeatField(DRY);
  readonly ground = new WetGround(this.field, this.time);
  readonly melt = new Melt(this.time, 40, 900, seaBody);
  /** Cold and wet: tinted, and never given a tint. */
  readonly stones = new HotRock({ max: 90, shade: 0.55, tinted: true });
  /** Frame length, game seconds. */
  dt = 0;
  private readonly mists: CardPool;
  private readonly drops: CardPool;
  private readonly halos: CardPool;
  private readonly way = new T.Vector3();
  private readonly eye = new T.Vector3();

  constructor() {
    const ink = airInk(this.time);
    this.mists = ink('mist', 420, 4);
    this.drops = ink('drop', 420, 5);
    this.halos = ink('halo', 160, 6);
    this.group.add(this.ground.mesh, this.melt.group, this.stones.mesh);
    for (const p of [this.mists, this.drops, this.halos]) this.group.add(p.mesh);
  }
  /** `(x, z)`: middle of the ground that remembers. */
  begin(t: number, dt: number, x: number, z: number): void {
    this.time.value = t;
    this.dt = dt;
    faceCamera();
    this.field.centre(x, z);
    this.field.cool(dt);
    this.ground.begin(x, z);
  }
  end(): void {
    this.ground.end();
    this.melt.end();
    this.stones.end();
    for (const p of [this.mists, this.drops, this.halos]) p.end();
  }

  /** Wets a ring of ground: `foam` 0..1 on it, `film` of running water, reached in about `ease` seconds. */
  wet(x: number, z: number, r0: number, r1: number, foam: number, film: number, ease = 0.08): void {
    this.field.ring(x, z, r0, r1, foam, film, Math.min(1, this.dt / ease));
  }
  mist(x: number, y: number, z: number, size: number, seed: number, u: number, tint: Hue = SPUME): void {
    if (u > 0 && u < 1) this.mists.tint(...tint).face(x, y, z, size, size, seed, u);
  }
  /** Spray thrown up off (x, y, z), `w` wide and `h` high at its best; `u` is its age 0..1. */
  gout(x: number, y: number, z: number, w: number, h: number, seed: number, u: number): void {
    if (u <= 0 || u >= 1) return;
    const up = 1 - (1 - u) ** 2;
    this.mist(x, y + h * 0.32 * (1 + up), z, Math.max(w, h * 0.7) * (0.7 + 0.5 * u), seed, u);
    for (let i = 0; i < 3; i++) {
      const k = seed + i * 13;
      const [a, b] = [dice(k, 51) - 0.5, dice(k, 52) - 0.5];
      const t = u * 0.8;
      const rise = h * (1.6 + 2 * dice(k, 53));
      this.drop(
        x + a * w * (1 + u),
        y + rise * t - 8 * t * t + h * 0.2,
        z + b * w * (1 + u),
        a * 4,
        rise - 16 * t,
        b * 4,
        0.13,
        1 - u,
      );
    }
  }
  halo(x: number, y: number, z: number, size: number, power: number, [r, g, b]: Hue = LUME): void {
    if (power > 0.01) this.halos.tint(r * power, g * power, b * power).face(x, y, z, size, size, 0, 0);
  }
  /** An unbroken thread of light through `path`, always turned to the eye; it tapers to `tail` of its width. */
  thread(path: readonly (readonly number[])[], w: number, ink: Ink, alpha: number, tail = 0.2): void {
    if (alpha < 0.02) return;
    const { way, eye } = this;
    for (const [i, p] of path.entries()) {
      const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
      way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      eye.set(p[0], p[1], p[2]).sub(camera.position).cross(way).normalize();
      eye.multiplyScalar(w * (1 - (1 - tail) * (i / (path.length - 1))));
      ribbonPoint(!i, p[0], p[1], p[2], eye.x, eye.y, eye.z, ink, alpha);
    }
  }
  drop(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    k: number,
    tint = SPUME,
  ): void {
    const way = this.way.set(vx, vy, vz);
    const v = way.length();
    if (v < 0.01 || k <= 0.01) return;
    way.divideScalar(v);
    this.drops.tint(...tint).along(x, y, z, size * 0.32, size * (0.9 + v * 0.1), way, dice(size * 1e3, 3) * 9, k);
  }

  /** Gobs and drops thrown from (x, y, z): `out` and `up` m/s at most. They rain back and wet the ground. */
  scatter(
    x: number,
    y: number,
    z: number,
    a: number,
    n: number,
    up: number,
    out: number,
    size: number,
    k: number,
  ): void {
    if (a <= 0 || a > 1.9) return;
    for (let i = 0; i < n; i++) {
      const s = i + k * 37;
      const turn = i * 2.4 + k;
      const vy = up * (0.35 + 0.65 * dice(s, 41));
      const h = vy * a - 0.5 * PULL * a * a;
      if (y + h < groundY(x, z) - 0.1) continue;
      const v = out * (0.25 + 0.75 * dice(s, 42));
      const [cx, cz] = [Math.cos(turn) * v, Math.sin(turn) * v];
      const [px, pz] = [x + cx * a, z + cz * a];
      const big = size * (0.3 + 0.9 * dice(s, 43) ** 2);
      if (i % 3) this.melt.gob(px, y + h, pz, cx, vy - PULL * a, cz, big * (1 - a * 0.35), 0.75 - a * 0.4);
      else this.drop(px, y + h, pz, cx, vy - PULL * a, cz, Math.min(0.3, big), 0.9 - a * 0.5);
    }
  }
  /** Water struck up from one spot: a torn crown, its gobs, spray and a wet patch. `size` about its height in m. */
  burst(x: number, y: number, z: number, a: number, size: number, k: number, ground = true): void {
    if (a <= 0 || a > 2) return;
    if (ground && size > 1.3) {
      const crown = { x, z, yaw: k, age: a, seed: k, run: 0 };
      this.melt.curtain({
        ...crown,
        rx: size * 0.28,
        rz: size * 0.28,
        high: size,
        out: size * 0.55,
        rise: 0.13,
        hang: 0.09,
        fall: 0.34,
      });
      this.melt.curtain({
        ...crown,
        seed: k + 5,
        rx: size * 0.1,
        rz: size * 0.1,
        high: size * 1.7,
        out: size * 0.15,
        rise: 0.17,
        hang: 0.1,
        fall: 0.36,
      });
    }
    if (ground && a < 0.3) this.wet(x, z, 0, size * (0.5 + a * 2.2), 0.95, 0.9);
    if (ground)
      this.scatter(x, y, z, a, Math.round(8 + size * 7), 4.5 + size * 2.4, 1.6 + size * 1.5, 0.1 + size * 0.11, k);
    else this.pop(x, y, z, a, size, k);
    if (!ground) return;
    for (let i = 0; i < 3; i++) {
      const turn = k + i * 2.1;
      const r = size * 0.22;
      const u = (a - i * 0.03) / (0.5 + size * 0.07);
      this.gout(x + Math.cos(turn) * r, y - 0.2, z + Math.sin(turn) * r, size * 1.2, size * 1.5, k + i * 7, u);
    }
    this.mist(x, y + size * 0.4 + a * 0.6, z, size * (1.3 + a * 1.6), k, a / 1.3);
    this.halo(x, y + size * 0.3, z, size * 3.2, (0.55 * Math.max(0, 1 - a / 0.22)) ** 1.4);
  }
  /** Water that goes off in the air on what it struck: threads flung every way, a puff and a patch below. */
  private pop(x: number, y: number, z: number, a: number, size: number, k: number): void {
    if (a > 0.7) return;
    for (let i = 0; i < 26; i++) {
      const [turn, tilt] = [i * 2.4 + k, dice(i + k, 45) * 1.9 - 0.45];
      const v = (3 + 6 * dice(i + k, 46)) * (0.6 + size * 0.5);
      const [cx, cy, cz] = [
        Math.cos(turn) * Math.cos(tilt) * v,
        Math.sin(tilt) * v,
        Math.sin(turn) * Math.cos(tilt) * v,
      ];
      const b = a * (1 - a * 0.5);
      const h = cy * b - 7 * a * a;
      this.melt.gob(
        x + cx * b,
        y + h,
        z + cz * b,
        cx * 1.6,
        cy - 14 * a,
        cz * 1.6,
        (0.11 + 0.17 * dice(i + k, 47)) * (1 - a * 1.2),
        0.5,
      );
    }
    this.mist(x, y, z, size * (1.1 + a * 1.5), k, 0.25 + a);
    if (a < 0.25) this.wet(x, z, 0, size * 1.3, 0.6, 0.6);
  }
  /** A ring of water running out from `r0` to `r1` over `time` seconds. */
  ring(x: number, z: number, a: number, r0: number, r1: number, high: number, time: number, k: number): void {
    if (a <= 0 || a > time + 0.6) return;
    for (let i = 0; i < 3; i++) {
      const u = i / 2;
      const r = r0 + (r1 - r0) * u;
      const age = a - time * u * 0.85;
      this.melt.curtain({
        x,
        z,
        yaw: k,
        rx: r,
        rz: r,
        high: high * (1 - u * 0.45),
        out: high * 0.7,
        age,
        rise: 0.12,
        hang: 0.05,
        fall: 0.3,
        run: 0,
        seed: k + i * 3,
      });
    }
    const front = r0 + (r1 - r0) * Math.min(1, a / time);
    if (a < time) this.wet(x, z, Math.max(0, front - 1.1), front, 0.9, 0.7);
  }
}
