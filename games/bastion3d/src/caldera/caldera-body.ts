// Fire that belongs to the mountain lord himself: the furnaces on his shoulders, his hands, the core in his chest and
// the ground that melts under each planted foot.
import * as T from 'three/webgpu';
import { CAST_TIME, MOUNTAIN_LORD, NOVA, RIFT, type Spell } from '../data/caldera.ts';
import { CALL } from '../data/caldera-beat.ts';
import { borrowFirelight } from '../fire/flames.ts';
import { dice } from '../fx/cards.ts';
import type { CalderaFire } from './caldera-fire.ts';
import { coreHeat } from './canyon-surface.ts';

const S = MOUNTAIN_LORD.sc;
const clamp = (t: number) => T.MathUtils.clamp(t, 0, 1);

function anchor(root: T.Object3D, name: string, x: number, y: number, z: number) {
  const bone = root.getObjectByName(name);
  if (!bone) throw Error(`Missing furnace socket ${name}`);
  const point = new T.Vector3();
  return () => bone.localToWorld(point.set(x, y, z));
}

function sockets(root: T.Object3D) {
  return {
    right: anchor(root, 'R_Upperarm', 0.021, -0.059, -0.096),
    left: anchor(root, 'L_Upperarm', 0.025, -0.06, 0.094),
    claw: anchor(root, 'L_Hand', 0.012, 0.047, -0.007),
    heart: anchor(root, 'Spine02', 0.188, 0.02, -0.057),
    fist: anchor(root, 'R_Hand', -0.019, 0.108, 0.003),
    feet: [anchor(root, 'L_ToeBase', 0, 0, 0), anchor(root, 'R_ToeBase', 0, 0, 0)],
  };
}

/** How hard the furnace draws for a cast: builds to the release, then falls away. */
export function draught(spell: Spell | undefined, phase: number): number {
  if (!spell) return 0;
  const release = spell === 'Barrage' ? CALL.press / CAST_TIME.Barrage : spell === 'Eruption' ? NOVA.start : RIFT.start;
  return clamp(phase / release) ** 2 * clamp((release + 0.23 - phase) / 0.23);
}

export class CalderaBody {
  readonly heart = new T.PointLight(0xff8730, 0, 8, 1.65);
  readonly ground = new T.PointLight(0xff681b, 0, 13, 1.65);
  private mounts?: ReturnType<typeof sockets>;
  private host?: T.Object3D;

  attach(root: T.Object3D): void {
    if (this.host === root) return;
    this.host = root;
    this.mounts = sockets(root);
  }

  draw(f: CalderaFire, t: number, power: number, throb: number, spell?: Spell): void {
    const m = this.mounts;
    if (!m) return;
    coreHeat.value = 1.62 + power * 3.2 + throb * 1.8 + 0.22 * Math.sin(t * 4.4);
    this.vent(f, m.right(), t, power, 0);
    this.vent(f, m.left(), t + 0.3, power, 5.1);
    this.hand(f, m.fist(), t, power * (spell === 'Fissure' ? 1.6 : 1), 1);
    this.hand(f, m.claw(), t + 0.2, power, 0.74);
    const { x, y, z } = m.heart();
    this.heart.position.set(x + Math.sin(f.yaw) * 1.4, y + 0.14, z + Math.cos(f.yaw) * 1.4);
    this.heart.intensity = coreHeat.value * 5.4;
    const p = f.at(0, 3.4);
    if (spell === 'Eruption') this.gather(f, x, y, z, t, power, throb);
    this.ground.position.set(p.x, p.y + 1.1, p.z);
    this.ground.intensity = 12 + 2.8 * Math.sin(t * 6.28) + throb * 34;
  }

  /** The soles melt the spot they stand on, and only while they stand on it. */
  tread(f: CalderaFire, gain: number): void {
    if (!this.mounts) return;
    for (const foot of this.mounts.feet) {
      const { x, y, z } = foot();
      if (y - f.at(0, 0).y < 0.075 * S) f.field.ring(x, z, 0, 0.8, 0.72, 0.62, gain);
    }
  }

  /** Lends the two lights to the nearest pool slots when they are not lights of their own (the lab's). */
  lend(): void {
    if (this.heart.parent) return;
    borrowFirelight(this.heart, 0);
    borrowFirelight(this.ground, 1);
  }

  private vent(f: CalderaFire, p: T.Vector3, t: number, power: number, k: number): void {
    const { x, y, z } = p;
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + k;
      const r = i ? 0.36 : 0;
      const h = (i ? 1.25 : 2.1) * (1 + power * 0.55) * (0.86 + 0.14 * Math.sin(a * 3 + t * 8));
      f.flame(x + r * Math.cos(a), y - 0.3, z + r * Math.sin(a), h, h * 0.62, a * 2, i ? 0.42 : 0.6 + power * 0.3);
    }
    for (let i = 0; i < 4; i++) {
      const u = (0.55 * t + i * 0.25 + k) % 1;
      f.smoke(x + 0.4 * Math.sin(i * 5 + k), y + 1.1 + 2.5 * u, z, 0.8 + 1.5 * u, i * 7 + k, 0.3 + 0.7 * u);
    }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + k;
      const u = (t * (0.8 + 0.5 * dice(i, 91)) + dice(i, 92)) % 1;
      const r = 0.2 + u * 0.8;
      const high = y + u * (1.7 + 1.5 * dice(i, 93) + power);
      f.spark(x + r * Math.sin(a + u), high, z + r * Math.cos(a + u), 0.075, 2.8 * (1 - u), 0.65, 2);
    }
    f.spark(x, y + 0.4, z, 2.6, 0.2 + power * 0.3, 0.15);
  }

  private hand(f: CalderaFire, p: T.Vector3, t: number, power: number, big: number): void {
    const { x, y, z } = p;
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4;
      const r = 0.34 * big;
      const h = big * (0.95 + 0.22 * Math.sin(t * 7 + i * 2) + power * 1.15);
      f.flame(x + r * Math.cos(a), y - 0.34, z + r * Math.sin(a), h, h * 0.66, a * 4 + big, 0.36 + power * 0.35);
    }
    for (let i = 0; i < 3 + power * 8; i++) {
      const u = (t * 1.6 + i * 0.319) % 1;
      const r = big * (0.4 + 0.5 * u);
      f.spark(x + r * Math.cos(i * 2.4), y + u * 1.3, z + r * Math.sin(i * 2.4), 0.065, (1 - u) * 2.4, 0.6, 2);
    }
    f.spark(x, y, z, 1.9 * big, 0.16 + 0.5 * power, 0.2);
  }

  /** Before the eruption the fire round him runs in over the floor and up into a ball that swells in his chest. */
  private gather(f: CalderaFire, x: number, y: number, z: number, t: number, power: number, throb: number): void {
    const { x: fx, y: floor, z: fz } = f.at(0, 0);
    for (let i = 0; i < 130; i++) {
      const u = (t * (0.8 + 0.6 * dice(i, 95)) + dice(i, 96)) % 1;
      const a = i * 2.4 + u * u * 2.6;
      const r = (1 - u) ** 1.5 * (4 + 8 * Math.sqrt(dice(i, 97)));
      const up = u ** 5;
      const px = fx + (x - fx) * up + r * Math.cos(a);
      const pz = fz + (z - fz) * up + r * Math.sin(a);
      const high = floor + 0.35 + (y - floor - 0.35) * up;
      f.spark(px, high, pz, 0.14 + 0.1 * power, (1.2 + 3.4 * power) * clamp(u * 5), 0.4 + 0.5 * u, 1.5);
    }
    // tongues licking round the ball
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + t * 3;
      const h = power * (1.1 + 0.5 * Math.sin(t * 11 + i * 2)) + throb * 0.5;
      f.flame(x + 0.5 * Math.cos(a), y - 0.4 + 0.4 * Math.sin(a), z + 0.5 * Math.sin(a), h, h * 0.8, i * 3.1, 0.6);
    }
    f.spark(x, y, z, 1.6 + power * 3 + throb * 1.1, power * 0.8 + throb * 0.35, 0.45);
  }
}
