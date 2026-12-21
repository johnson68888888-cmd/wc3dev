// The crowned stag's thorn tide. Warning: the exact strip ahead of him splits and bleeds. Impact: Tripo briars tear
// out of it from the near end to the far end, throwing earth and blood. Carry: they stand, then sink back. Aftermath:
// the strip stays torn in the world and its rot cools. Every piece comes from the cast's age and a seeded hash.
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { THORN_TIDE as TIDE } from '../data/thornwood-lab.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { EARTH, type Moment, type Rgb, type WoodlandFx } from './woodland-fx.ts';

const BLOOD: Rgb = [1.7, 0.07, 0.03];
const p = new T.Vector3();
const q = new T.Vector3();
const home = new T.Vector3();
const ahead = new T.Vector3();
const side = new T.Vector3();

/** Overshoot as a slab or thicket heaves up: 0 → 1.15 → 1. */
function heave(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return 1 - (1 - u) ** 3 + Math.sin(u * Math.PI) * 0.15;
}

export class ThornTide {
  private stamped = -1;
  private cast = -1;

  reset(): void {
    this.stamped = -1;
    this.cast = -1;
  }

  draw(fx: WoodlandFx, m: Moment, root: T.Object3D, chest: T.Object3D): void {
    const hit = STRIKE_PHASE * m.duration;
    const age = m.cast - hit;
    chest.getWorldPosition(home);
    home.y = groundY(home.x, home.z);
    const yaw = root.rotation.y;
    ahead.set(Math.sin(yaw), 0, Math.cos(yaw));
    side.set(ahead.z, 0, -ahead.x);
    if (m.cast < this.cast) this.stamped = -1;
    this.cast = m.cast;
    if (m.jump) this.stamped = age >= 0 ? TIDE.rows : -1;
    if (age < 0) this.warn(fx, m, age);
    for (let row = 0; row < TIDE.rows; row++) this.row(fx, row, age, m.jump);
  }

  /** Spot `row` of the strip: its distance ahead, a sideways wander and when the wave reaches it. */
  private spot(row: number, out: T.Vector3): number {
    const f = (row + 0.5) / TIDE.rows;
    const d = TIDE.near + (TIDE.far - TIDE.near) * f;
    const off = (dice(row, 11) - 0.5) * TIDE.half * 1.1;
    out.copy(home).addScaledVector(ahead, d).addScaledVector(side, off);
    out.y = groundY(out.x, out.z);
    return f * TIDE.wave;
  }

  /** The ground inside the strip cracks and bleeds from his hooves outward before the thorns come. */
  private warn(fx: WoodlandFx, m: Moment, age: number) {
    const k = 1 + age / TIDE.warn;
    if (k <= 0) return;
    for (let row = 0; row < TIDE.rows; row++) {
      const f = (row + 0.5) / TIDE.rows;
      if (f > k * 1.15) break;
      this.spot(row, p);
      fx.ground.strike(p.x, p.z, TIDE.half * 0.8, 0.66, Math.min(1, m.dt * 4));
      const u = (m.t * 1.4 + dice(row, 3)) % 1;
      q.set(p.x + (dice(row, 4) - 0.5) * TIDE.half, p.y + 0.1 + u * 0.6, p.z + (dice(row, 5) - 0.5) * 2);
      fx.dust(q, 0.45 + u * 0.5, row + 50, u * 0.9, EARTH);
      fx.spark(q.set(p.x, p.y + 0.15, p.z), 1.2, 0.18 * k, BLOOD);
    }
  }

  private row(fx: WoodlandFx, row: number, cast: number, jump: boolean) {
    const due = this.spot(row, p);
    const age = cast - due;
    if (age < 0) return;
    if (row >= this.stamped && !jump) {
      fx.ground.strike(p.x, p.z, TIDE.half * 0.9, 1);
      this.stamped = row + 1;
    }
    const life = TIDE.hold + TIDE.sink;
    if (age < life) this.thicket(fx, row, age);
    if (age < 0.8) this.burst(fx, row, age);
    for (let i = 0; i < 5; i++) fx.toss(p, i, row * 31 + 9, age, 1.6, 1.4, 0.42, Math.max(0, 1 - age * 0.6));
  }

  /** Three to five briars per spot, sizes on a power law, leaning out of the strip; they sink after `hold`. */
  private thicket(fx: WoodlandFx, row: number, age: number) {
    const count = 3 + Math.floor(dice(row, 21) * 3);
    const sink = Math.max(0, age - TIDE.hold) / TIDE.sink;
    for (let i = 0; i < count; i++) {
      const k = row * 17 + i;
      const grow = heave((age - 0.05 * i) / 0.22);
      if (grow <= 0) continue;
      const size = (1.1 + 2.6 * dice(k, 1) ** 2.2) * grow;
      const a = dice(k, 2) * 6.28;
      const r = TIDE.half * 0.6 * dice(k, 3);
      const x = p.x + Math.cos(a) * r;
      const z = p.z + Math.sin(a) * r;
      const y = groundY(x, z) - size * (0.25 + 0.9 * sink * sink);
      const lean = (dice(k, 4) - 0.5) * 0.7;
      const heat = Math.max(0, 1.2 - age * 0.7) * (1 - sink);
      fx.thorns.push(x, y, z, size, size * (1.1 + 0.4 * dice(k, 5)), size, a, lean, lean * 0.6, heat);
    }
  }

  /** The moment a thicket breaks through: blood sprays on arcs, soil rolls out low and settles. */
  private burst(fx: WoodlandFx, row: number, age: number) {
    const u = age / 0.8;
    for (let i = 0; i < 9; i++) {
      const a = dice(row * 9 + i, 6) * 6.28;
      const out = 0.4 + 2.2 * dice(i, row + 40) * Math.sqrt(u);
      const rise = (2.8 + 2 * dice(i, row)) * age - 5 * age * age;
      q.set(p.x + Math.cos(a) * out, p.y + 0.3 + Math.max(0, rise), p.z + Math.sin(a) * out);
      fx.spark(q, 0.12 + 0.08 * dice(i, row + 2), 2.6 * (1 - u), BLOOD, 1.7);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + dice(row, i + 60);
      q.set(p.x + Math.cos(a) * (0.6 + 1.4 * u), p.y + 0.3 + 0.8 * u, p.z + Math.sin(a) * (0.6 + 1.4 * u));
      fx.dust(q, 1 + 1.6 * u, row * 4 + i + 90, u, EARTH);
      if (i === 0) fx.miasma(q, 1.4 + 2 * u, row + 120, u, 0.5);
    }
  }
}
