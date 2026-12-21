// The Thornwood's walkers on two legs. Oak guardian: a pale soul in split bark, leaves it sheds and earth its root fist
// breaks. Pikeman: the thrust that cuts the air. Net hunter: a bolt that opens its net in flight. Priestess: amber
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
const BARK: Rgb = [0.3, 0.22, 0.15];
const WIND: Rgb = [0.38, 0.42, 0.45];
const STEEL: Rgb = [1.5, 1.2, 0.7];
const p = new T.Vector3();
const q = new T.Vector3();
const d = new T.Vector3();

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

export class OakWork implements Work {
  private readonly chest: T.Object3D;
  private readonly crown: T.Object3D;
  private readonly fists: Swing[];
  private readonly treads: Treads;
  private readonly leaves = new History(40);
  private readonly blow = new Blow();

  constructor(root: T.Object3D) {
    this.chest = anchor(root, 'Spine02');
    this.crown = anchor(root, 'Head');
    this.fists = ['L_Hand', 'R_Hand'].map((b) => new Swing(anchor(root, b), 0.22, [0.06, 0.3, 0.27]));
    this.treads = new Treads(root, ['L_Foot', 'R_Foot'], 0.5, 0.34);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    if (m.jump) this.leaves.clear();
    const age = strikeAge(m);
    this.treads.draw(fx, m);
    this.soul(fx, m);
    for (const f of this.fists) f.draw(fx, m, age > -0.22 && age < 0.04, 0.22);
    // the crown sheds a leaf now and then, a shower when the body swings
    const shake = m.phase > 0.3 && age < 0.3 ? 0.08 : 0.7;
    this.crown.getWorldPosition(p);
    p.x += (dice(Math.floor(m.t * 9), 1) - 0.5) * 1.2;
    p.z += (dice(Math.floor(m.t * 9), 2) - 0.5) * 1.2;
    this.leaves.add(m.t, p, 0, shake);
    this.leaves.each(m.t, 7, (a, s, n) => flutter(fx, s, a, n, 0.16));
    if (this.blow.landed(m)) fx.ground.strike(m.aim.x, m.aim.z, 1.3, 0.56);
    this.smash(fx, m, age);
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

  /** The root fist breaks the ground: clods, bark splinters, a ring of low dust and a spark of soul. */
  private smash(fx: WoodlandFx, m: Moment, age: number) {
    if (age < 0 || age > 3) return;
    p.copy(m.aim).setY(groundY(m.aim.x, m.aim.z));
    for (let i = 0; i < 10; i++) fx.toss(p, i, 23, age, 1.6, 0.9, 0.22, 0);
    for (let i = 0; i < 9; i++) {
      const a = dice(i, 41) * 6.28;
      const t = Math.min(age, 0.7);
      q.set(p.x + Math.cos(a) * 1.6 * t, p.y + 0.4 + 3 * t - 4.5 * t * t, p.z + Math.sin(a) * 1.6 * t);
      if (q.y < p.y) q.y = p.y + 0.03;
      fx.leaf(q, 0.12 + 0.1 * dice(i, 42), i * 2 + 1, age * 9 + i, Math.max(0, age - 1.6) / 1.2, BARK);
    }
    if (age < 1.2) {
      const u = age / 1.2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.28 + dice(i, 43);
        q.set(p.x + Math.cos(a) * (0.4 + 1.6 * u), p.y + 0.25 + 0.5 * u, p.z + Math.sin(a) * (0.4 + 1.6 * u));
        fx.dust(q, 0.6 + 0.9 * u, i + 70, u);
      }
      fx.spark(q.copy(m.aim), 1.2, 0.5 * (1 - u), SOUL);
    }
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
    this.tip.getWorldPosition(p);
    d.subVectors(m.aim, p);
    const gap = d.length();
    if (gap > 0.01) d.divideScalar(gap);
    // the air parts round the spearhead: thin lines along the thrust, then a short cone where it lands
    if (age > -0.16 && age < 0) {
      const u = (age + 0.16) / 0.16;
      for (let i = 0; i < 4; i++) {
        q.set(p.x + (dice(i, 1) - 0.5) * 0.18, p.y + (dice(i, 2) - 0.5) * 0.18, p.z + (dice(i, 3) - 0.5) * 0.18);
        q.addScaledVector(d, -0.9);
        fx.streak(q, d, 0.9 + 0.5 * u, 0.025, 1 - u, WIND, i);
      }
    }
    if (age < 0 || age > 0.3) return;
    const u = age / 0.3;
    for (let i = 0; i < 7; i++) {
      q.set(dice(i, 4) - 0.5, dice(i, 5) - 0.5, dice(i, 6) - 0.5)
        .multiplyScalar(0.9)
        .add(d)
        .normalize();
      fx.streak(m.aim, q, 0.3 + 0.7 * u, 0.03, u, WIND, i + 10);
    }
    for (let i = 0; i < 10; i++) {
      q.set(dice(i, 7) - 0.5, dice(i, 8), dice(i, 9) - 0.5).normalize();
      p.copy(m.aim).addScaledVector(q, 0.8 * Math.sqrt(u));
      p.y -= 2 * age * age;
      fx.spark(p, 0.05, 2.2 * (1 - u), STEEL, 2);
    }
  }
}
