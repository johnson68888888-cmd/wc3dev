// The crowned stag's charge. Charge-up: he paws the ground, the lane bleeds along its edge, and the blood on his outer
// antlers hardens into two blades that grow till they reach the soil. Impact: he runs the lane down in one stroke; the
// blades plough two furrows and throw earth and blood aside in two walls. End: he tosses his crown, and one great
// crescent of blood rips up ahead of him. No thorns: here it is his own weight that strikes.
import * as T from 'three/webgpu';
import { between } from '../data/cast-beat.ts';
import { bloodCharge, bloodThrob } from '../data/stag-beat.ts';
import { HORN_RUSH as RUSH } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import type { Curtain } from '../fx/melt.ts';
import { groundY } from '../world/heights.ts';
import type { CastMark } from './stag-state.ts';
import { EARTH, type Moment, type Rgb, type WoodlandFx } from './woodland-fx.ts';
import { GORE, goreGobs, splatter } from './woodland-thorns.ts';

/** The dull light in a blade's root. */
const GLINT: Rgb = [0.62, 0.008, 0.024];
/** Half the distance between the two furrows, and between two spots along the lane. */
const FURROW = 1.05;
const STEP = 1;
/** Seconds before the strike at which his hoof scrapes. */
const SCRAPES = [0.76, 0.44] as const;
/** How far ahead of the horn a blade meets the soil, metres. */
const REACH = 2.6;
/** The crescent: seconds it lasts, metres between its points, and how far ahead of and under the horns it hangs. */
const SLASH = { time: 0.5, long: 8.5, ahead: 3.2, under: 2.2 } as const;
const p = new T.Vector3();
const q = new T.Vector3();
const from = new T.Vector3();
const way = new T.Vector3();
const out = new T.Vector3();
const wall: Curtain = {
  ...{ x: 0, z: 0, yaw: 0, rx: 0.16, rz: 1, high: 2.5, out: 1.3, age: 0 },
  ...{ rise: 0.1, hang: 0.08, fall: 0.4, run: RUSH.dash, seed: 0 },
};

export class HornRush {
  private readonly tips: readonly T.Object3D[];
  private at = -1;
  /** Seconds after the strike on the last frame. */
  private before = 0;

  /** `tips`: the two leading points of his antlers first, his left before his right. */
  constructor(tips: readonly T.Object3D[]) {
    this.tips = tips;
  }

  draw(fx: WoodlandFx, m: Moment, mark: Readonly<CastMark>): void {
    const age = m.t - mark.at;
    if (age < -RUSH.warn || age > RUSH.dash + RUSH.hold) return;
    if (mark.at !== this.at) this.before = -RUSH.warn;
    this.at = mark.at;
    const long = RUSH.chest + mark.run;
    const sin = Math.sin(mark.yaw);
    const cos = Math.cos(mark.yaw);
    if (age < 0) this.charge(fx, mark, age, long, cos, sin);
    else this.walls(fx, mark, age, cos, sin);
    const n = Math.floor(long / STEP);
    for (let i = 0; i < n; i++) {
      const far = (i + 0.5) * STEP;
      p.set(mark.x + sin * far, 0, mark.z + cos * far);
      p.y = groundY(p.x, p.z);
      const late = RUSH.dash * Math.max(0, (far - RUSH.chest) / mark.run);
      this.crack(fx, m, i, age + RUSH.warn * (1 - (0.7 * far) / long), age - late, cos, sin);
      this.trample(fx, m, i, age - late, late, cos, sin);
    }
    if (age < RUSH.dash + 0.3) this.horns(fx, age, cos, sin);
    p.set(mark.x + sin * long, 0, mark.z + cos * long);
    p.y = groundY(p.x, p.z);
    this.toss(fx, m, age - RUSH.dash);
    this.slash(fx, age - RUSH.dash, cos, sin);
    this.before = age;
  }

  /** The lane bleeds along its edge, and his right hoof throws the soil back twice. */
  private charge(fx: WoodlandFx, mark: Readonly<CastMark>, age: number, long: number, cos: number, sin: number) {
    const reach = long * Math.min(1, bloodCharge(2, age) * 2);
    for (let far = 1.5; far <= reach; far += 0.4)
      for (const s of [-1, 1]) {
        const x = mark.x + sin * far + cos * s * (RUSH.half + 0.25);
        const z = mark.z + cos * far - sin * s * (RUSH.half + 0.25);
        fx.ground.bleed(x, z, 0.28, 1);
      }
    q.set(mark.x + sin * 1.7 - cos * 1.6, 0, mark.z + cos * 1.7 + sin * 1.6);
    q.y = groundY(q.x, q.z);
    for (const [k, before] of SCRAPES.entries()) {
      const since = age + before;
      for (let i = 0; i < 9; i++) fx.toss(q, i, 950 + k * 8, since, 2.2, 1.3, 0.4, 0);
      for (let i = 0; i < 4; i++) {
        const u = since / 0.8;
        const back = 0.4 + 1.6 * u;
        p.set(q.x - sin * back, q.y + 0.3 + 0.4 * u, q.z - cos * back + (dice(i, k + 5) - 0.5));
        fx.dust(p, 1 + 1.3 * u, i + k * 5 + 960, u, EARTH);
      }
    }
  }

  /** A blade on the leading point of each antler: it carries the horn's own line on and bends down into the soil. */
  private horns(fx: WoodlandFx, age: number, cos: number, sin: number) {
    const grown = age < 0 ? between(0.12, 1, bloodCharge(2, age)) : 1;
    const spent = between(RUSH.dash, RUSH.dash + 0.3, age);
    for (const [i, s] of [1, -1].entries()) {
      this.tips[i].getWorldPosition(from);
      q.set(from.x + sin * REACH + cos * s * 0.5, 0, from.z + cos * REACH - sin * s * 0.5);
      q.y = groundY(q.x, q.z) + 0.1;
      way.copy(q).sub(from);
      const full = way.length();
      way.divideScalar(full);
      out.set(cos * s * 0.3 + sin, 0.8, -sin * s * 0.3 + cos);
      const pulse = 1 + 0.08 * bloodThrob(2, age);
      fx.blades.push(from, way, out, full * grown * pulse, 1.6, 0.35 + 1.2 * grown, spent);
      fx.gore.gob(from.x, from.y, from.z, sin * 14, 0, cos * 14, 0.24 * grown * (1 - spent), 0.9);
      fx.spark(from, 0.9, 0.35 * grown * (1 - spent), GLINT);
      if (age < 0 || age > RUSH.dash) continue;
      goreGobs(fx, q, 0.1 + 0.15 * dice(i, Math.floor(age * 60)), 5, 4, 5, 970 + Math.floor(age * 60));
    }
  }

  /** Two walls of blood and mud run down the lane behind the blades. */
  private walls(fx: WoodlandFx, mark: Readonly<CastMark>, age: number, cos: number, sin: number) {
    const mid = RUSH.chest + mark.run / 2;
    for (const s of [-1, 1]) {
      wall.x = mark.x + sin * mid + cos * s * FURROW;
      wall.z = mark.z + cos * mid - sin * s * FURROW;
      wall.yaw = mark.yaw;
      wall.rz = mark.run / 2;
      wall.age = age;
      wall.seed = 21 + s;
      fx.gore.curtain(wall);
    }
  }

  /** Spot `i` of the lane splits along both furrows; (cos, -sin) points to his left. */
  private crack(fx: WoodlandFx, m: Moment, i: number, since: number, age: number, cos: number, sin: number) {
    if (since < 0 || age >= 0) return;
    for (const s of [-1, 1]) {
      const off = s * (0.55 + 0.16 * (dice(i, s + 4) - 0.5));
      q.set(p.x + cos * off, p.y, p.z - sin * off);
      fx.ground.strike(q.x, q.z, 0.62, 0.74, Math.min(1, m.dt * 9));
      fx.toss(q, s + 1, i * 17 + 900, since, 0.5, 0.4, 0.2, 0.1);
      fx.dust(q.setY(q.y + 0.12 + 0.3 * since), 0.35 + 0.5 * since, i * 2 + s + 840, since / 0.7, EARTH);
    }
  }

  /** He is over spot `i`: the whole width of the lane is torn open and thrown aside. */
  private trample(fx: WoodlandFx, m: Moment, i: number, age: number, late: number, cos: number, sin: number) {
    if (age < 0) return;
    if (m.jump || this.before < late) fx.ground.strike(p.x, p.z, RUSH.half * 1.15, 1);
    splatter(fx, p, age, 6, 1.5, 1.3, i * 9 + 1200, GORE);
    for (const s of [-1, 1]) {
      q.set(p.x + cos * s, p.y, p.z - sin * s);
      for (let j = 0; j < 5; j++) fx.toss(q, j, i * 29 + s + 1300, age, 2, 2.1, 0.42, 0.12);
      const u = age / 1.1;
      const far = 0.8 + 1.7 * Math.sqrt(u);
      q.set(p.x + cos * s * far, p.y + 0.35 + 1.1 * u, p.z - sin * s * far);
      fx.dust(q, 1.1 + 1.9 * u, i * 3 + s + 1400, u, EARTH);
    }
  }

  /** The crescent his two leading horns draw as he throws his crown up: it hangs between and ahead of them. */
  private slash(fx: WoodlandFx, age: number, cos: number, sin: number) {
    if (age <= 0 || age >= SLASH.time) return;
    const rise = 1 - (1 - between(0, 0.16, age)) ** 3;
    const tilt = -0.5 + 1.35 * rise;
    this.tips[0].getWorldPosition(from);
    from.add(this.tips[1].getWorldPosition(q)).multiplyScalar(0.5);
    way.set(-cos, 0.12, sin).normalize();
    out.set(sin * Math.cos(tilt), Math.sin(tilt), cos * Math.cos(tilt));
    const long = SLASH.long * (0.6 + 0.4 * rise);
    from.addScaledVector(way, -long / 2);
    from.x += sin * SLASH.ahead;
    from.z += cos * SLASH.ahead;
    from.y -= SLASH.under;
    fx.blades.push(from, way, out, long, 2.1, 2.2, between(0.14, SLASH.time, age));
  }

  /** The toss of his crown at the end of the lane, `age` seconds ago. */
  private toss(fx: WoodlandFx, m: Moment, age: number) {
    if (age < 0) return;
    if (m.jump || this.before < RUSH.dash) fx.ground.strike(p.x, p.z, 1.7, 1);
    goreGobs(fx, p, age, 30, 6, 10, 1490);
    splatter(fx, p, age, 20, 2.6, 2.6, 1500, GORE);
    for (let i = 0; i < 12; i++) fx.toss(p, i, 1510, age, 2.8, 2.6, 0.55, 0.2);
    const u = age / 1.4;
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785 + dice(i, 63);
      const r = 0.7 + 2 * Math.sqrt(u);
      q.set(p.x + Math.cos(a) * r, p.y + 0.3 + 1.1 * u, p.z + Math.sin(a) * r);
      fx.dust(q, 1.2 + 1.9 * u, i + 1530, u, EARTH);
    }
  }
}
