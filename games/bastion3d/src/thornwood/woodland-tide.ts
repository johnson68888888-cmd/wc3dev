// The crowned stag's thorn tide. Warning: something burrows out from under him along the exact strip, heaving the soil,
// creepers crawl up out of it and thorn tips tremble in blood where each thicket will stand. Impact: the thorns tear
// out from the near end to the far end and close in a pair of giant antlers. Carry: they stand, bleeding. Aftermath:
// they dry and crumble; blood soaks away into torn soil. No fire and no glow anywhere.
import * as T from 'three/webgpu';
import { THORN_TIDE as TIDE, WITHER } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import type { CastMark } from './stag-state.ts';
import { EARTH, type Moment, type WoodlandFx } from './woodland-fx.ts';
import { antlerCrown, type Clump, creeper, driveUp, GORE, SPENT, splatter, thicket } from './woodland-thorns.ts';

const p = new T.Vector3();
const q = new T.Vector3();
const home = new T.Vector3();
const ahead = new T.Vector3();
const side = new T.Vector3();
const clump: Clump = { k: 0, x: 0, z: 0, spread: TIDE.half * 0.62, yaw: 0, since: 0, age: 0, hold: TIDE.hold, tall: 1 };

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
    clump.k = row;
    clump.x = p.x;
    clump.z = p.z;
    clump.yaw = yaw;
    clump.age = age;
    clump.since = this.passed(row, cast);
    thicket(fx, m, clump);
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

  /** The tide ends in his own mark: two great antlers of thorn that snap together over the far end of the strip. */
  private crown(fx: WoodlandFx, cast: number, yaw: number) {
    const age = cast - TIDE.wave - 0.04;
    if (age <= 0 || age > TIDE.hold + WITHER) return;
    this.place(TIDE.far - 0.9, 0, p);
    const out = driveUp(age / 0.26);
    const dead = Math.max(0, age - TIDE.hold) / WITHER;
    const size = TIDE.crown;
    // they come up spread wide and pull in as they lock
    const wide = size * (1.35 - 0.35 * Math.min(1, age / 0.34));
    antlerCrown(fx, p, size, wide, out, yaw, dead, 1.1 - age * 0.3);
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
