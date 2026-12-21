// The Thornwood's walkers on two legs. Oak guardian: a pale soul in split bark, leaves it sheds and earth its root fist
// breaks. Pikeman: the thrust that cuts the air. Net hunter: a heavy bolt, and the net as his skill. Priestess: amber
// light drawn into her palm and sent out as a seed that blooms where it lands (the last two in woodland-shots.ts).
import * as T from 'three/webgpu';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import type { Moment, Rgb, WoodlandFx, Work } from './woodland-fx.ts';
import { Blow, Swing, strikeAge, Treads } from './woodland-kit.ts';
import { anchor, History } from './woodland-track.ts';

const SOUL: Rgb = [0.2, 0.95, 0.85];
export const LEAVES: readonly Rgb[] = [
  [0.2, 0.22, 0.09],
  [0.36, 0.2, 0.08],
  [0.27, 0.27, 0.12],
];
/** Seconds the oak's roots stand before they are back under the ground. */
const ROOTS = 3.2;
const WIND: Rgb = [0.38, 0.42, 0.45];
const STEEL: Rgb = [1.5, 1.2, 0.7];
const p = new T.Vector3();
const q = new T.Vector3();

/** A leaf or splinter `age` seconds after it broke free at `s`: it flutters down, lies a while and fades. */
export function flutter(
  fx: WoodlandFx,
  s: { x: number; y: number; z: number },
  age: number,
  n: number,
  size: number,
): void {
  const floor = groundY(s.x, s.z) + 0.03;
  const fall = 0.7 + 0.5 * dice(n, 1);
  const y = Math.max(floor, s.y - fall * age);
  const sway = Math.min(age, (s.y - floor) / fall);
  q.set(s.x + Math.sin(sway * 3.1 + n) * 0.35 + sway * 0.2, y, s.z + Math.cos(sway * 2.3 + n) * 0.3);
  const lying = age - (s.y - floor) / fall;
  fx.leaf(q, size, n * 2, lying > 0 ? n : sway * 5 + n, Math.max(0, lying - 2.5) / 1.5, LEAVES[n % 3]);
}

/** Roots answer the fist at `s`, facing `s.k`: one knot bursts up beyond it, runners buckle the ground outward one
 *  after another, then all draw back down. */
function roots(fx: WoodlandFx, s: { x: number; y: number; z: number; k: number }, age: number, n: number) {
  const back = Math.max(0, age - 1.7) / (ROOTS - 1.7);
  const up = (late: number) => {
    const u = Math.min(1, Math.max(0, age - late) / 0.18);
    return (1 - (1 - u) ** 3 + 0.14 * Math.sin(u * Math.PI)) * (1 - back * back);
  };
  const rise = up(0.03);
  const size = 1.9;
  const x = s.x + Math.sin(s.k) * 0.95;
  const z = s.z + Math.cos(s.k) * 0.95;
  if (rise > 0.02) fx.props.burst.push(x, groundY(x, z) - size * (1.02 - rise), z, size, size, size, s.k, 0.12, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = s.k + 0.55 + i * 0.86 + (dice(i, n) - 0.5) * 0.5;
    const out = 1.15 + 0.7 * dice(i, n + 1);
    const long = 1.2 + 1.3 * dice(i, n + 2) ** 2;
    const lift = up(0.05 + 0.09 * out * dice(i, n + 3));
    if (lift <= 0.02) continue;
    const rx = s.x + Math.sin(a) * out;
    const rz = s.z + Math.cos(a) * out;
    // only the back of each ridge breaks the ground, its ends stay buried; its long axis is its x, turned to run
    // askew of the way out from the fist
    const y = groundY(rx, rz) - long * (0.22 + 0.2 * (1 - lift));
    fx.props.ridge.push(rx, y, rz, long, long, long, a - Math.PI / 2 + (dice(i, n + 4) - 0.5) * 1.5, 0, 0, 0);
  }
}

export class OakWork implements Work {
  private readonly chest: T.Object3D;
  private readonly crown: T.Object3D;
  private readonly treads: Treads;
  private readonly leaves = new History(40);
  private readonly blow = new Blow();
  /** Where the fist went into the ground: the roots there outlive the clip. */
  private readonly holes = new History(3);
  private readonly root: T.Object3D;

  constructor(root: T.Object3D) {
    this.root = root;
    this.chest = anchor(root, 'Spine02');
    this.crown = anchor(root, 'Head');
    this.treads = new Treads(root, ['L_Foot', 'R_Foot'], 0.5, 0.34);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    if (m.jump) {
      this.leaves.clear();
      this.holes.clear();
    }
    const age = strikeAge(m);
    this.treads.draw(fx, m);
    this.soul(fx, m);
    // the crown sheds a leaf now and then, a shower when the body swings
    const shake = m.phase > 0.3 && age < 0.3 ? 0.08 : 0.7;
    this.crown.getWorldPosition(p);
    p.x += (dice(Math.floor(m.t * 9), 1) - 0.5) * 1.2;
    p.z += (dice(Math.floor(m.t * 9), 2) - 0.5) * 1.2;
    this.leaves.add(m.t, p, 0, shake);
    this.leaves.each(m.t, 7, (a, s, n) => flutter(fx, s, a, n, 0.16));
    const floor = groundY(m.aim.x, m.aim.z);
    const slam = m.aim.y - floor < 0.6;
    p.copy(m.aim);
    if (slam) p.y = floor;
    const hit = this.blow.landed(m);
    if (hit && slam) fx.ground.strike(p.x, p.z, 1.5, 0.62);
    if (slam && (hit || (m.jump && age >= 0))) this.holes.add(m.t - age, p, this.root.rotation.y);
    this.holes.each(m.t, ROOTS, (a, s, n) => roots(fx, s, a, n));
    this.smash(fx, age, slam);
  }

  /** The soul shows through the split bark: a few cold motes climb out of the chest and fade. */
  private soul(fx: WoodlandFx, m: Moment) {
    this.chest.getWorldPosition(p);
    const breath = 0.6 + 0.4 * Math.sin(m.t * 1.7);
    fx.spark(p, 0.9, 0.06 * breath, SOUL);
    for (let i = 0; i < 6; i++) {
      const u = (m.t * (0.25 + 0.1 * dice(i, 3)) + i / 6) % 1;
      q.set(p.x + Math.sin(i * 2.4 + u * 2) * 0.35, p.y + u * 1.6 - 0.3, p.z + Math.cos(i * 2.4 + u * 2) * 0.35);
      fx.spark(q, 0.06, 1.4 * Math.sin(u * Math.PI) * breath, SOUL, 1.5);
    }
  }

  /** The fist lands at `p`: splinters of its own bark and a knock of dust where it hits. Only a fist that reaches the
   *  ground (`slam`) throws clods and rolls dust out over it. */
  private smash(fx: WoodlandFx, age: number, slam: boolean) {
    if (age < 0 || age > 3) return;
    for (let i = 0; i < 9; i++) fx.toss(p, i, 41, age, 1.9, slam ? 1.5 : 0.5, 0.4, 0, fx.props.bark);
    if (slam) return this.quake(fx, age);
    const u = age / 0.55;
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + dice(i, 43);
      const out = 0.2 + 0.5 * Math.sqrt(u);
      q.set(p.x + Math.cos(a) * out, p.y + Math.sin(i * 2.1) * out, p.z + Math.sin(a) * out);
      fx.dust(q, 0.35 + 0.5 * u, i + 70, u);
    }
  }

  private quake(fx: WoodlandFx, age: number) {
    const u = age / 1.2;
    for (let i = 0; i < 8; i++) {
      const a = i * 0.8 + dice(i, 43);
      const out = 0.4 + 1.6 * u;
      q.set(p.x + Math.cos(a) * out, p.y + 0.25 + 0.5 * u, p.z + Math.sin(a) * out);
      fx.dust(q, 0.6 + 0.9 * u, i + 70, u);
    }
    for (let i = 0; i < 10; i++) fx.toss(p, i, 23, age, 1.6, 0.9, 0.22, 0);
  }
}

export class PikemanWork implements Work {
  private readonly tip: T.Object3D;
  private readonly cut: Swing;
  private readonly treads: Treads;

  constructor(root: T.Object3D) {
    this.tip = anchor(root, 'PikeTip');
    this.cut = new Swing(this.tip, 0.05, WIND);
    this.treads = new Treads(root, ['L_Foot', 'R_Foot'], 0.22, 0);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    const age = strikeAge(m);
    this.treads.draw(fx, m);
    this.cut.draw(fx, m, age > -0.2 && age < 0.03, 0.2);
    if (age < 0 || age > 0.3) return;
    const u = age / 0.3;
    // where the point lands: a small knock of dust and a few chips of light off the steel
    fx.dust(m.aim, 0.3 + 0.5 * u, 12, u);
    for (let i = 0; i < 7; i++) {
      q.set(dice(i, 7) - 0.5, dice(i, 8), dice(i, 9) - 0.5).normalize();
      p.copy(m.aim).addScaledVector(q, 0.5 * Math.sqrt(u));
      p.y -= 2 * age * age;
      fx.spark(p, 0.035, 1.8 * (1 - u), STEEL, 2);
    }
  }
}
