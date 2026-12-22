// The crowned stag's thorn tide. Charge: with every heartbeat a swell of blood runs out from under him along the exact
// strip, lifting the soil, and blood seeps out along its edge. Impact: he stamps, and the thorns tear out row by row,
// each taller than the last, behind a wave of blood. At the far end two pairs of giant antlers snap shut. Aftermath:
// they shake the blood off, dry and crumble. No fire and no glow anywhere.
import * as T from 'three/webgpu';
import { between } from '../data/cast-beat.ts';
import { bloodCharge } from '../data/stag-beat.ts';
import { THORN_TIDE as TIDE, WITHER } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import type { Curtain } from '../fx/melt.ts';
import { groundY } from '../world/heights.ts';
import type { CastMark } from './stag-state.ts';
import { EARTH, type Moment, type WoodlandFx } from './woodland-fx.ts';
import { antlers, type Clump, creeper, driveUp, GORE, goreGobs, SPENT, splatter, thicket } from './woodland-thorns.ts';

const p = new T.Vector3();
const q = new T.Vector3();
const home = new T.Vector3();
const ahead = new T.Vector3();
const side = new T.Vector3();
const LONG = TIDE.far - TIDE.near;
const clump: Clump = {
  ...{ k: 0, x: 0, z: 0, spread: TIDE.half * 0.62, yaw: 0, since: 0, age: 0, hold: TIDE.hold, tall: 1, cage: 0 },
};
/** Swells of the charge: share of it at which each sets out, one per heartbeat; the last arrives as he stamps. */
const SWELLS = [0, 0.3, 0.55, 0.75] as const;
const swell: Curtain = {
  ...{ x: 0, z: 0, yaw: 0, rx: TIDE.half * 0.75, rz: 1.1, high: 0.8, out: -1.3, age: 0.2 },
  ...{ rise: 0.2, hang: 0.1, fall: 0.3, run: 0, seed: 3 },
};
const wave: Curtain = {
  ...{ x: 0, z: 0, yaw: 0, rx: TIDE.half * 0.45, rz: LONG / 2, high: 1.9, out: 1.1, age: 0 },
  ...{ rise: 0.1, hang: 0.08, fall: 0.38, run: TIDE.wave, seed: 7 },
};
const splash: Curtain = {
  ...{
    x: 0,
    z: 0,
    yaw: 0,
    rx: 1,
    rz: 1,
    high: 3.2,
    out: 1.6,
    age: 0,
    rise: 0.09,
    hang: 0.08,
    fall: 0.45,
    run: 0,
    seed: 11,
  },
};
/** Lean of the end antlers while they stand open, and shut. */
const OPEN = -0.6;
const SHUT = 0.46;

/** Seconds after the strike until the last of it is gone. */
const OVER = TIDE.wave + TIDE.hold + 0.4 + SPENT * WITHER;

export class ThornTide {
  private stamped = -1;
  private at = -1;

  draw(fx: WoodlandFx, m: Moment, mark: Readonly<CastMark>): void {
    const age = m.t - mark.at;
    if (age < -TIDE.warn || age > OVER) return;
    home.set(mark.x, 0, mark.z);
    const { yaw } = mark;
    ahead.set(Math.sin(yaw), 0, Math.cos(yaw));
    side.set(ahead.z, 0, -ahead.x);
    if (mark.at !== this.at) this.stamped = -1;
    this.at = mark.at;
    if (m.jump) this.stamped = age >= 0 ? TIDE.rows : -1;
    if (age < 0) this.charge(fx, m, age, yaw);
    else this.flood(fx, age, yaw);
    for (let row = 0; row < TIDE.rows; row++) this.row(fx, m, row, age, yaw);
    this.jaws(fx, age, yaw);
  }

  /** Spot `row` of the strip: its distance ahead, a sideways wander and when the wave reaches it. */
  private spot(row: number, out: T.Vector3): number {
    const f = (row + 0.5) / TIDE.rows;
    this.place(TIDE.near + LONG * f, (dice(row, 11) - 0.5) * TIDE.half * 0.9, out);
    return f * TIDE.wave;
  }

  private place(far: number, off: number, out: T.Vector3) {
    out.copy(home).addScaledVector(ahead, far).addScaledVector(side, off);
    out.y = groundY(out.x, out.z);
  }

  /** Seconds since the first swell passed `row`. */
  private passed(row: number, age: number): number {
    return age + TIDE.warn - ((row + 0.5) / TIDE.rows) * TIDE.warn * 0.4;
  }

  private charge(fx: WoodlandFx, m: Moment, age: number, yaw: number) {
    const c = bloodCharge(0, age);
    this.edge(fx, c);
    for (const [i, from] of SWELLS.entries()) {
      const u = between(from, Math.min(1, from + 0.4), c);
      if (u <= 0 || u >= 1) continue;
      this.place(TIDE.near + LONG * u, 0, p);
      const power = 0.6 + 0.25 * i;
      Object.assign(swell, { x: p.x, z: p.z, yaw, high: 0.75 * power, seed: 3 + i });
      fx.gore.curtain(swell);
      fx.ground.strike(p.x, p.z, TIDE.half, 0.8, Math.min(1, m.dt * 14));
      goreGobs(fx, p, 0.05 + ((u * 5) % 1) * 0.3, 7, 2.4, 3.2 * power, 60 + i * 9 + Math.floor(u * 5));
      for (let k = 0; k < 2; k++) {
        this.place(TIDE.near + LONG * u - 0.5, (k - 0.5) * 2.2, q);
        fx.dust(q.setY(q.y + 0.25), 1 + 0.5 * power, i * 5 + k + 50, 0.15 + 0.5 * u, EARTH);
      }
    }
  }

  /** Blood seeps out along the edge of the strip, from his end to the far one. */
  private edge(fx: WoodlandFx, c: number) {
    const reach = LONG * Math.min(1, c * 2.2);
    for (let far = 0; far <= reach; far += 0.4)
      for (const s of [-1, 1]) {
        this.place(TIDE.near + far, s * (TIDE.half + 0.12 * (dice(Math.round(far * 5), s + 3) - 0.5)), q);
        fx.ground.bleed(q.x, q.z, 0.3, 1);
      }
    if (reach < LONG) return;
    for (let off = -TIDE.half; off <= TIDE.half; off += 0.4) {
      this.place(TIDE.far, off, q);
      fx.ground.bleed(q.x, q.z, 0.3, 1);
    }
  }

  /** The stamp splashes under his hooves and drives a wave of blood down the strip. */
  private flood(fx: WoodlandFx, age: number, yaw: number) {
    this.place(TIDE.near + LONG / 2, 0, p);
    Object.assign(wave, { x: p.x, z: p.z, yaw, age });
    fx.gore.curtain(wave);
    this.place(TIDE.near - 0.4, 0, p);
    goreGobs(fx, p, age, 16, 5, 7, 15);
    for (let i = 0; i < 8; i++) fx.toss(p, i, 21, age, 2.8, 1.8, 0.45, 0.2);
  }

  private row(fx: WoodlandFx, m: Moment, row: number, cast: number, yaw: number) {
    const age = cast - this.spot(row, p);
    if (age >= 0 && row >= this.stamped && !m.jump) {
      fx.ground.strike(p.x, p.z, TIDE.half * 0.9, 1);
      this.stamped = row + 1;
    }
    this.creep(fx, row, age, yaw);
    clump.k = row;
    clump.x = p.x;
    clump.z = p.z;
    clump.yaw = yaw;
    clump.age = age;
    clump.since = this.passed(row, cast);
    clump.tall = 0.7 + (0.75 * row) / (TIDE.rows - 1);
    thicket(fx, m, clump);
    splatter(fx, p, age, 9, 1.9, 2.2, row * 9 + 40, GORE);
    // the blood shaken off as they start to dry
    splatter(fx, p.setY(p.y + 1.4), age - TIDE.hold, 5, 1.6, 0.5, row * 9 + 43, GORE);
    p.y -= 1.4;
    if (age <= 0) return;
    for (let i = 0; i < 4; i++) fx.toss(p, i, row * 31 + 9, age, 1.8, 1.7, 0.38, 0.22);
    const u = age / 1.1;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + dice(row, i + 60);
      const out = 0.5 + 1.3 * Math.sqrt(u);
      q.set(p.x + Math.cos(a) * out, p.y + 0.25 + 0.7 * u, p.z + Math.sin(a) * out);
      fx.dust(q, 0.9 + 1.4 * u, row * 4 + i + 90, u, EARTH);
    }
  }

  /** Creepers crawl out of the loosened soil behind the first swell and lie across the strip; they go down last. */
  private creep(fx: WoodlandFx, row: number, age: number, yaw: number) {
    const u = driveUp((this.passed(row, age + ((row + 0.5) / TIDE.rows) * TIDE.wave) - 0.1) / 0.45);
    const dead = Math.max(0, age - TIDE.hold - 0.3) / WITHER;
    for (const s of [-1, 1]) {
      const k = row * 5 + s;
      const size = 1.5 + 1.3 * dice(k, 71);
      const off = s * TIDE.half * (0.35 + 0.4 * dice(k, 72));
      const x = p.x + side.x * off;
      const z = p.z + side.z * off;
      creeper(fx, x, z, size, u, yaw + dice(k, 73) * 6.28, dead, 1 - 0.4 * u);
    }
  }

  /** The tide ends in his own mark: two pairs of antlers rise wide open and bite shut over the last of the strip. */
  private jaws(fx: WoodlandFx, cast: number, yaw: number) {
    const age = cast - TIDE.wave;
    if (age <= 0 || age > TIDE.hold + WITHER + 0.3) return;
    const { long, snap } = TIDE.bite;
    const shut = driveUp(between(snap - 0.07, snap + 0.03, age));
    const lean = OPEN + (SHUT - OPEN) * shut;
    const dead = Math.max(0, age - TIDE.hold - 0.3) / WITHER;
    for (const end of [0, 1]) {
      this.place(TIDE.far - long * (1 - end) - (end ? 0.2 : -0.2), 0, p);
      antlers(fx, p, TIDE.crown, driveUp(age / 0.15), yaw + Math.PI * end, lean, dead, 1.1 - age * 0.3);
      for (let i = 0; i < 5; i++) fx.toss(p, i, 811 + end * 7, age, 2.4, 2, 0.48, 0.25);
    }
    this.place(TIDE.far - long / 2, 0, p);
    const bit = age - snap;
    Object.assign(splash, { x: p.x, z: p.z, age: bit });
    fx.gore.curtain(splash);
    goreGobs(fx, p, bit, 26, 6, 9, 777);
    splatter(fx, p, bit, 26, 3.2, 4.2, 777, GORE);
    const u = bit / 1.3;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + dice(i, 61);
      const r = 0.8 + 2.2 * Math.sqrt(Math.max(0, u));
      q.set(p.x + Math.cos(a) * r, p.y + 0.3 + u, p.z + Math.sin(a) * r);
      fx.dust(q, 1.2 + 1.9 * u, i + 190, u, EARTH);
    }
  }
}
