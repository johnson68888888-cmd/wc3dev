// The crowned stag, the Thornwood's world boss. Blood, thorn and rot are his materials, never fire: the heart beats in
// his chest, the antlers drip, dark fog rolls off his back, and black thorns answer every blow of his crown.
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { bloodThrob, STAG_STRIKE } from '../data/stag-beat.ts';
import { STAG_CAST, WITHER } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { StagSpells } from './stag-spells.ts';
import type { CastMark } from './stag-state.ts';
import { EARTH, type Moment, type Rgb, type WoodlandFx } from './woodland-fx.ts';
import { heartbeat } from './woodland-heart.ts';
import { BloodThirst } from './woodland-thirst.ts';
import { GORE, SPENT, splatter, thorn } from './woodland-thorns.ts';
import { anchor, Feet, History } from './woodland-track.ts';

const BLOOD: Rgb = [0.9, 0.012, 0.035];
const ROT_BREATH: Rgb = [0.25, 0.2, 0.2];
const p = new T.Vector3();
const q = new T.Vector3();
/** Seconds the thorns of a blow stand; with their withering they outlast the clip. */
const STAND = 0.8;
const DOWN = new T.Vector3(0, -1, 0);

/** Seconds until his heart is still, and until his side hits the ground: his fall in view.ts keeps to it. */
const STILL = 0.7;
export const FALL = 0.85;

/** Points of his antlers in the rest pose: the two that lead when he lowers his crown (left, right), then two outer
 *  ones. The whole crown hangs on the head bone; the small bones above it carry no mesh and drift off it. */
const ANTLERS = [
  [0.169, 1, 0.407],
  [-0.243, 0.987, 0.241],
  [0.291, 0.963, 0.273],
  [-0.294, 0.958, 0.133],
] as const;

export class StagWork {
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
  private readonly drips = new History(24);
  /** Where the crown struck the ground: what it left there outlives the clip. */
  private readonly blows = new History(4);
  private readonly spells: StagSpells;
  private readonly marks: readonly CastMark[];
  private readonly thirst = new BloodThirst();
  private age = -1;
  private fallen = false;

  /** `root` in its rest pose; `marks` are his casts, by STAG_CAST number. */
  constructor(root: T.Object3D, marks: readonly CastMark[]) {
    this.root = root;
    this.marks = marks;
    this.size = root.scale.x;
    this.heart = anchor(root, 'HeartCore');
    this.nose = anchor(root, 'tripoHead_1', [0, 0.575, 0.372]);
    this.tips = ANTLERS.map((point) => anchor(root, 'tripoHead_0', point));
    this.spells = new StagSpells(this.tips, this.heart);
    this.back = [anchor(root, 'tripoSpine_1', [0, 0.6, -0.12]), anchor(root, 'tripoSpine_3', [0, 0.62, 0.16])];
    this.feet = new Feet(root, ['ForeL_Hoof', 'ForeR_Hoof', 'HindL_Hoof', 'HindR_Hoof']);
  }

  /** His body and all he does this frame; `dead` seconds after he fell (below 0: alive). */
  draw(fx: WoodlandFx, m: Moment, dead = -1): void {
    if (m.jump) for (const h of [this.breath, this.fog, this.steps, this.drips, this.blows]) h.clear();
    const life = dead < 0 ? 1 : Math.max(0, 1 - dead / STILL);
    const full = m.cast < 0 ? 0 : bloodThrob(m.skill, m.cast - STAG_STRIKE[m.skill]);
    const beat = Math.max(heartbeat(m.t, Math.max(0, m.phase)), 1.6 * full) * life;
    if (life > 0) this.pulse(fx, m, beat);
    if (dead < 0) this.act(fx, m, beat);
    else this.collapse(fx, m, dead);
    this.steps.each(m.t, 1.6, (age, s, n) => this.dust(fx, age, s, n));
    this.thirst.draw(fx, m, this.root, this.heart, life);
    this.lie(fx, m);
  }

  /** What his blows and casts left on the ground; it goes on without him. */
  lie(fx: WoodlandFx, m: Moment): void {
    if (m.jump) this.blows.clear();
    this.blows.each(m.t, STAND + 0.4 + SPENT * WITHER, (a, b, n) => {
      p.set(b.x, b.y, b.z);
      this.answer(fx, a, 0.3 * this.size, n % 1000);
    });
    this.spells.draw(fx, m, this.marks);
  }

  private act(fx: WoodlandFx, m: Moment, beat: number) {
    this.fallen = false;
    this.exhale(fx, m);
    this.rot(fx, m);
    this.antlers(fx, m, beat);
    this.feet.step(m.jump, (at, foot) => this.stomp(fx, at, foot, m));
    this.strike(fx, m, m.cast >= 0 && m.skill !== STAG_CAST.tide);
  }

  /** His side hits the ground along its whole length, half his height to the right of where he stood. */
  private collapse(fx: WoodlandFx, m: Moment, dead: number) {
    if (this.fallen || dead < FALL) return;
    this.fallen = true;
    if (m.jump) return;
    const yaw = this.root.rotation.y;
    const over = 0.45 * this.size;
    const x = this.root.position.x - Math.cos(yaw) * over;
    const z = this.root.position.z + Math.sin(yaw) * over;
    for (let i = -2; i <= 2; i++) {
      const far = i * 0.17 * this.size;
      p.set(x + Math.sin(yaw) * far, 0, z + Math.cos(yaw) * far);
      p.y = groundY(p.x, p.z);
      fx.ground.strike(p.x, p.z, 0.2 * this.size, 0.75);
      this.steps.add(m.t + i * 1e-4, p, 10);
    }
  }

  /** The heart lights his chest and the ground under him; the blow flares it. */
  private pulse(fx: WoodlandFx, m: Moment, beat: number) {
    this.heart.getWorldPosition(p);
    const gap = ((m.phase - STRIKE_PHASE) * m.duration) / 0.18;
    const flare = m.phase >= 0 ? Math.exp(-gap * gap) : 0;
    fx.light(p, 0x9c0620, 1.5 + 3.5 * beat + 5 * flare, 0.8 * this.size);
    fx.spark(p, 0.3 * this.size, 0.05 + 0.1 * beat, BLOOD);
  }

  /** Every few seconds a long breath, cold vapour fouled with rot; a hard snort as he lowers his crown. */
  private exhale(fx: WoodlandFx, m: Moment) {
    const cycle = (m.t * 0.31) % 1;
    const snort = m.phase > 0.28 && m.phase < 0.4;
    this.nose.getWorldPosition(p);
    if (cycle < 0.14 || snort) this.breath.add(m.t, p, this.root.rotation.y, snort ? 0.07 : 0.17);
    const s = this.size;
    this.breath.each(m.t, 2.2, (age, b, n) => {
      const u = age / 2.2;
      const ahead = (0.08 + 0.2 * Math.sqrt(u)) * s;
      const side = (dice(n, 1) - 0.5) * 0.06 * s * u;
      q.set(b.x + Math.sin(b.k) * ahead + Math.cos(b.k) * side, b.y - 0.05 * s * u, b.z + Math.cos(b.k) * ahead);
      fx.vapour(q, (0.05 + 0.16 * u) * s, n, u, ROT_BREATH);
      if (n % 2 === 0) fx.miasma(q, (0.05 + 0.13 * u) * s, n + 5, u, 0.12);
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
      fx.miasma(q, (0.1 + 0.32 * u) * s, n, u, 0.1 + 0.16 * (1 - u));
    });
  }

  /**
   * Blood gathers on the antler tips, swells and falls in long drops, faster while he winds up; each tip steams rot.
   */
  private antlers(fx: WoodlandFx, m: Moment, beat: number) {
    const wind = m.phase > 0.15 && m.phase < STRIKE_PHASE ? (m.phase - 0.15) / (STRIKE_PHASE - 0.15) : 0;
    for (const [i, tip] of this.tips.entries()) {
      tip.getWorldPosition(p);
      const every = wind > 0 ? 0.22 : 1.7;
      const swell = (m.t / every + i * 0.37) % 1;
      fx.drop(q.copy(p).setY(p.y - 0.05 - 0.05 * swell), 0.05 + 0.07 * swell, 0, GORE);
      if (swell < 0.1) this.drips.add(m.t + i * 1e-4, p, i, wind > 0 ? 0.05 : 0.3);
      fx.spark(p, 0.55 + 0.5 * wind, 0.05 * beat + 0.12 * wind, BLOOD);
      const u = (m.t * 0.35 + i * 0.29) % 1;
      q.set(p.x + 0.15 * Math.sin(m.t + i), p.y + 0.15 + 0.8 * u, p.z);
      fx.miasma(q, 0.35 + 0.8 * u, i + 60, u, 0.08 + 0.2 * wind);
    }
    this.drips.each(m.t, 2.6, (age, d) => {
      const y = d.y - 0.1 - 4.9 * age * age;
      const floor = groundY(d.x, d.z) + 0.03;
      if (y > floor) fx.fling(q.set(d.x, y, d.z), DOWN, 0.075, 1 + Math.min(2.2, age * 5), GORE);
      else fx.drop(q.set(d.x, floor, d.z), 0.13, Math.min(1, (age - Math.sqrt((d.y - floor) / 4.9)) / 1.6), GORE);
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

  /** Windup draws blood up through the soil where the crown will land; the blow is answered by a fan of black thorns
   *  that drive up round it, throw earth and gore, then wither. In the circle and the charge
   *  (`mute`) the skill answers instead. */
  private strike(fx: WoodlandFx, m: Moment, mute: boolean) {
    const before = this.age;
    this.age = m.phase >= 0 ? (m.phase - STRIKE_PHASE) * m.duration : -9;
    const age = this.age;
    const r = 0.3 * this.size;
    p.copy(m.aim);
    p.y = groundY(p.x, p.z);
    if (!mute && age > -0.5 && age < 0) fx.ground.strike(p.x, p.z, r * (1 + age), 0.7, 0.08);
    if (!mute && age >= 0 && (before < 0 || m.jump)) {
      fx.ground.strike(p.x, p.z, r, 1);
      this.blows.add(m.t - age, p);
    }
  }

  /** What blow number `n` at `p` tore out of the ground, `age` seconds ago. */
  private answer(fx: WoodlandFx, age: number, r: number, n: number) {
    this.fan(fx, age, r, n);
    splatter(fx, p, age, 24, r * 1.3, r * 1.3, 5, GORE);
    for (let i = 0; i < 18; i++) fx.toss(p, i, 77, age, r * 1.6, r * 0.9, 0.12 * this.size, 0.22);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.28 + dice(i, 8);
      const u = Math.min(1, age / 2.4);
      const out = r * (0.6 + 1.5 * Math.sqrt(u));
      q.set(p.x + Math.cos(a) * out, p.y + 0.4 + u * 1.2, p.z + Math.sin(a) * out);
      fx.dust(q, r * (0.6 + u), i + 300, u, EARTH);
    }
  }

  /** Nine thorns round the blow at `p`, `r` metres out; every third is a hook that claws outward. */
  private fan(fx: WoodlandFx, age: number, r: number, n: number) {
    for (let j = 0; j < 9; j++) {
      const i = j + n * 9;
      const a = j * 0.7 + dice(i, 81) * 0.5 + n;
      const late = 0.02 + 0.09 * dice(i, 82);
      const out = age > late ? Math.min(1, ((age - late) / 0.12) ** 0.5) : 0;
      const size = r * (0.5 + 0.6 * dice(i, 83));
      const at = r * (0.35 + 0.55 * dice(i, 84));
      const dead = Math.max(0, age - STAND - 0.4 * dice(i, 85)) / WITHER;
      const lean = j % 3 === 0 ? 0 : 0.25 + 0.45 * dice(i, 86);
      const piece = j % 3 === 0 ? 'arch' : 'spire';
      thorn(fx, piece, p.x + Math.sin(a) * at, p.z + Math.cos(a) * at, size, out, a, lean, dead, 1.1 - age * 0.6);
    }
  }
}
