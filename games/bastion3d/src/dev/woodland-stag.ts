// The crowned stag, the Thornwood's world boss. Rot is his material: it beats in his chest, bleeds from his antlers,
// rolls off his back as dark fog, splits the ground under his hooves and, in his thorn tide, tears briars out of it.
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { EARTH, type Moment, type Rgb, type WoodlandFx, type Work } from './woodland-fx.ts';
import { heartbeat } from './woodland-lights.ts';
import { ThornTide } from './woodland-thorns.ts';
import { anchor, Feet, History } from './woodland-track.ts';

const BLOOD: Rgb = [1.6, 0.06, 0.03];
const EMBER: Rgb = [1.4, 0.18, 0.04];
const ROT_BREATH: Rgb = [0.5, 0.44, 0.43];
const p = new T.Vector3();
const q = new T.Vector3();
const dir = new T.Vector3();

export class StagWork implements Work {
  private readonly root: T.Object3D;
  private readonly size: number;
  private readonly heart: T.Object3D;
  private readonly nose: T.Object3D;
  private readonly tips: T.Object3D[];
  private readonly back: T.Object3D[];
  private readonly feet: Feet;
  private readonly breath = new History(24);
  private readonly fog = new History(40);
  private readonly steps = new History(16);
  private readonly drips = new History(12);
  private readonly tide = new ThornTide();
  private age = -1;

  constructor(root: T.Object3D) {
    this.root = root;
    this.size = root.scale.x;
    this.heart = anchor(root, 'HeartCore');
    this.nose = anchor(root, 'tripoHead_1', [0, 0.575, 0.372]);
    this.tips = [
      anchor(root, 'tripoHead_3'),
      anchor(root, 'bone_11'),
      anchor(root, 'tripoHead_2'),
      anchor(root, 'bone_10'),
    ];
    this.back = [anchor(root, 'tripoSpine_1', [0, 0.6, -0.12]), anchor(root, 'tripoSpine_3', [0, 0.62, 0.16])];
    this.feet = new Feet(root, ['ForeL_Hoof', 'ForeR_Hoof', 'HindL_Hoof', 'HindR_Hoof']);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    if (m.jump) for (const h of [this.breath, this.fog, this.steps, this.drips]) h.clear();
    const beat = heartbeat(m.t, Math.max(0, m.phase));
    this.pulse(fx, m, beat);
    this.exhale(fx, m);
    this.rot(fx, m);
    this.antlers(fx, m, beat);
    this.feet.step(m.jump, (at, foot) => this.stomp(fx, at, foot, m));
    this.steps.each(m.t, 1.6, (age, s, n) => this.dust(fx, age, s, n));
    this.strike(fx, m);
    if (m.cast >= 0) this.tide.draw(fx, m, this.root, this.heart);
    else this.tide.reset();
  }

  /** The heart lights his chest and the ground under him; the blow flares it. */
  private pulse(fx: WoodlandFx, m: Moment, beat: number) {
    this.heart.getWorldPosition(p);
    const gap = ((m.phase - STRIKE_PHASE) * m.duration) / 0.18;
    const flare = m.phase >= 0 ? Math.exp(-gap * gap) : 0;
    fx.light(p, 0xff2416, 4 + 9 * beat + 40 * flare, 0.8 * this.size + 6 * flare);
    fx.spark(p, 0.3 * this.size, 0.05 + 0.1 * beat, BLOOD);
  }

  /** Every few seconds a long breath, cold vapour fouled with rot; a hard snort as he lowers his crown. */
  private exhale(fx: WoodlandFx, m: Moment) {
    const cycle = (m.t * 0.31) % 1;
    const snort = m.phase > 0.28 && m.phase < 0.4;
    this.nose.getWorldPosition(p);
    if (cycle < 0.14 || snort) this.breath.add(m.t, p, this.root.rotation.y, snort ? 0.04 : 0.09);
    const s = this.size;
    this.breath.each(m.t, 2.2, (age, b, n) => {
      const u = age / 2.2;
      const ahead = (0.08 + 0.2 * Math.sqrt(u)) * s;
      const side = (dice(n, 1) - 0.5) * 0.06 * s * u;
      q.set(b.x + Math.sin(b.k) * ahead + Math.cos(b.k) * side, b.y - 0.05 * s * u, b.z + Math.cos(b.k) * ahead);
      fx.vapour(q, (0.06 + 0.2 * u) * s, n, u, ROT_BREATH);
      if (n % 3 === 0) fx.miasma(q, (0.05 + 0.15 * u) * s, n + 5, u, 0.25);
    });
  }

  /** Rot sheds from his back, slides down his flanks and settles round the hooves, where it lingers. */
  private rot(fx: WoodlandFx, m: Moment) {
    for (const [i, b] of this.back.entries()) this.fog.add(m.t + i * 1e-4, b.getWorldPosition(p), i, 0.3);
    const s = this.size;
    this.fog.each(m.t, 5, (age, f, n) => {
      const u = age / 5;
      const a = dice(n, 2) * 6.28;
      const out = (0.05 + 0.25 * Math.sqrt(u)) * s;
      const x = f.x + Math.cos(a) * out;
      const z = f.z + Math.sin(a) * out;
      const floor = groundY(x, z) + 0.06 * s;
      q.set(x, Math.max(floor, f.y - (f.y - floor) * Math.min(1, u * 2.2)), z);
      fx.miasma(q, (0.1 + 0.32 * u) * s, n, u, 0.18 + 0.25 * (1 - u));
    });
  }

  /** Blood embers creep along the antlers with the heartbeat, flaring in the windup; drops fall from the tips. */
  private antlers(fx: WoodlandFx, m: Moment, beat: number) {
    const wind = m.phase > 0.15 && m.phase < STRIKE_PHASE ? (m.phase - 0.15) / (STRIKE_PHASE - 0.15) : 0;
    for (const [i, tip] of this.tips.entries()) {
      tip.getWorldPosition(p);
      for (let j = 0; j < 4; j++) {
        const u = (m.t * (0.4 + 0.2 * dice(i, j)) + dice(j, i + 9)) % 1;
        q.set(p.x + (dice(i * 7 + j, 3) - 0.5) * 0.4, p.y - 0.6 + u * 0.9, p.z + (dice(i * 7 + j, 4) - 0.5) * 0.4);
        fx.spark(q, 0.09 + 0.06 * dice(j, i), (1 - u) * (0.5 * beat + 2.4 * wind), EMBER, 1.6);
      }
      fx.spark(p, 0.7 + wind, 0.12 * beat + 0.5 * wind, BLOOD);
      if (i < 2 && (m.t * 0.45 + i * 0.5) % 1 < 0.02) this.drips.add(m.t, p, i, 0.4);
    }
    this.drips.each(m.t, 3, (age, d) => {
      const fallen = 4.9 * age * age;
      const floor = groundY(d.x, d.z);
      q.set(d.x, Math.max(floor + 0.03, d.y - fallen), d.z);
      fx.drop(q, 0.11, q.y <= floor + 0.04 ? Math.min(1, (age - Math.sqrt((d.y - floor) / 4.9)) / 2) : 0, BLOOD);
    });
  }

  /** A planted hoof shakes the soil loose and leaves split, scuffed ground. */
  private stomp(fx: WoodlandFx, at: T.Vector3, foot: number, m: Moment) {
    const heavy = m.phase >= 0 ? 1 : 0.6;
    fx.ground.strike(at.x, at.z, 0.12 * this.size, 0.3 + 0.25 * heavy);
    this.steps.add(m.t, at, foot + 10 * heavy);
  }

  private dust(fx: WoodlandFx, age: number, s: { x: number; y: number; z: number; k: number }, n: number) {
    const heavy = s.k >= 10 ? 1 : 0.6;
    const r = 0.16 * this.size * heavy;
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + dice(n, i) * 0.8;
      const u = age / 1.6;
      const out = r * (0.35 + Math.sqrt(u));
      q.set(s.x + Math.cos(a) * out, s.y + 0.2 + u * r * (0.4 + dice(i, n)), s.z + Math.sin(a) * out);
      fx.dust(q, r * (0.7 + u * 1.3), n + i, u, EARTH);
    }
    q.set(s.x, s.y, s.z);
    for (let i = 0; i < 3 * heavy; i++) fx.toss(q, i, n, age, r * 1.6, r * 0.8, 0.1 * this.size * heavy, 0);
  }

  /** Windup bleeds the ground where the blow will land; the blow throws earth and blood and leaves it split. */
  private strike(fx: WoodlandFx, m: Moment) {
    const before = this.age;
    this.age = m.phase >= 0 ? (m.phase - STRIKE_PHASE) * m.duration : -9;
    const r = 0.3 * this.size;
    p.copy(m.aim);
    p.y = groundY(p.x, p.z);
    if (this.age > -0.5 && this.age < 0) fx.ground.strike(p.x, p.z, r * (1 + this.age), 0.62, 0.06);
    if (before < 0 && this.age >= 0 && !m.jump) fx.ground.strike(p.x, p.z, r, 1);
    const age = this.age;
    if (age < 0 || age > 3) return;
    fx.light(q.copy(p).setY(p.y + 1.5), 0xff3318, 30 * Math.exp(-age * 7), 10);
    for (let i = 0; i < 22; i++) fx.toss(p, i, 77, age, r * 1.8, r * 1.1, 0.13 * this.size, Math.max(0, 1 - age * 0.8));
    for (let i = 0; i < 26 && age < 0.6; i++) {
      const u = age / 0.6;
      dir.set(dice(i, 5) - 0.5, 0.4 + dice(i, 6), dice(i, 7) - 0.5).normalize();
      q.copy(p)
        .addScaledVector(dir, r * 1.4 * Math.sqrt(u))
        .setY(q.y - 2 * age * age + 0.4);
      fx.spark(q, 0.14, 3 * (1 - u), BLOOD, 1.8);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.28 + dice(i, 8);
      const u = Math.min(1, age / 2.4);
      const out = r * (0.6 + 1.5 * Math.sqrt(u));
      q.set(p.x + Math.cos(a) * out, p.y + 0.4 + u * 1.2, p.z + Math.sin(a) * out);
      fx.dust(q, r * (0.6 + u), i + 300, u, EARTH);
      if (i % 3 === 0) fx.miasma(q, r * (0.8 + u), i + 400, u, 0.4);
    }
  }
}
