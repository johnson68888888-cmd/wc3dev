// The Thornwood's beasts. Boar: breath, pawing and a charge that throws the ground. Spider: venom that drips, soaks
// and splashes, and silk it trails. Beetle: a shell that catches light, seeping toxin and the clamp of its pincers.
// Yak: breath and hoof dust only.
import * as T from 'three/webgpu';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { EARTH, type Moment, type Rgb, type WoodlandFx, type Work } from './woodland-fx.ts';
import { Blow, Breath, Swing, strikeAge, Treads } from './woodland-kit.ts';
import { anchor, History } from './woodland-track.ts';

const IVORY: Rgb = [0.5, 0.47, 0.4];
const VENOM: Rgb = [0.55, 0.08, 0.8];
const VENOM_MIST: Rgb = [0.34, 0.2, 0.42];
const SILK: Rgb = [0.55, 0.56, 0.6];
const TOXIN: Rgb = [0.5, 0.9, 0.12];
const GLINT: Rgb = [1.2, 1.25, 1.35];
const STEEL: Rgb = [1.6, 1.25, 0.6];
const q = new T.Vector3();
const p = new T.Vector3();
const d = new T.Vector3();

/** A spray from `at` on arcs: `n` motes, `reach` metres, lasting `life`, light `c`. */
function spray(fx: WoodlandFx, at: T.Vector3, age: number, n: number, reach: number, life: number, c: Rgb, k: number) {
  if (age < 0 || age > life) return;
  const u = age / life;
  for (let i = 0; i < n; i++) {
    d.set(dice(i, k) - 0.5, 0.25 + dice(i, k + 1), dice(i, k + 2) - 0.5).normalize();
    q.copy(at).addScaledVector(d, reach * Math.sqrt(u) * (0.5 + dice(i, k + 3)));
    q.y -= 3 * age * age;
    fx.spark(q, 0.05 + 0.04 * dice(i, k + 4), 2.4 * (1 - u), c, 1.8);
  }
}

/** Earth thrown out low round `at`, `r` metres. */
function kick(fx: WoodlandFx, at: T.Vector3, age: number, r: number, k: number) {
  if (age < 0 || age > 1.4) return;
  const u = age / 1.4;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + dice(k, i);
    q.set(at.x + Math.cos(a) * r * (0.4 + u), at.y + r * (0.2 + 0.6 * u), at.z + Math.sin(a) * r * (0.4 + u));
    fx.dust(q, r * (0.7 + 1.1 * u), k + i, u, EARTH);
  }
}

export class BoarWork implements Work {
  private readonly breath: Breath;
  private readonly treads: Treads;
  private readonly tusks: Swing[];
  private readonly blow = new Blow();

  constructor(root: T.Object3D) {
    this.breath = new Breath(root, 'bone_19', [0, 0.205, 0.47], 2.6);
    this.treads = new Treads(root, ['ForeL_Hoof', 'ForeR_Hoof', 'HindL_Hoof', 'HindR_Hoof'], 0.32, 0.32);
    this.tusks = [-1, 1].map((s) => new Swing(anchor(root, 'bone_19', [0.12 * s, 0.15, 0.42]), 0.05, IVORY));
  }

  draw(fx: WoodlandFx, m: Moment): void {
    const age = strikeAge(m);
    this.breath.draw(fx, m, m.phase > 0.18 && m.phase < 0.32);
    this.treads.draw(fx, m);
    for (const t of this.tusks) t.draw(fx, m, age > -0.14 && age < 0.06);
    if (this.blow.landed(m)) fx.ground.strike(m.aim.x, m.aim.z, 0.9, 0.48);
    p.copy(m.aim).setY(groundY(m.aim.x, m.aim.z));
    // the charge drags a skid of dust behind it, then the hit throws soil and bone-pale grit
    if (age > -0.45 && age < 0) kick(fx, this.breath.nose.getWorldPosition(q).setY(p.y), age + 0.45, 0.4, 900);
    kick(fx, p, age, 0.55, 940);
    spray(fx, q.copy(m.aim), age, 12, 0.9, 0.35, [0.9, 0.82, 0.62], 31);
    for (let i = 0; i < 7; i++) fx.toss(p, i, 51, age, 1.4, 0.7, 0.16, 0);
  }
}

export class SpiderWork implements Work {
  private readonly fangs: T.Object3D;
  private readonly sac: T.Object3D;
  private readonly spinneret: T.Object3D;
  private readonly drips = new History(12);
  private readonly silk = new History(64);
  private readonly treads: Treads;
  private readonly blow = new Blow();

  constructor(root: T.Object3D) {
    this.fangs = anchor(root, 'bone_1', [0, 0.14, 0.3]);
    this.sac = anchor(root, 'bone_25', [0, 0.42, -0.14]);
    this.spinneret = anchor(root, 'bone_26', [0, 0.42, -0.34]);
    this.treads = new Treads(
      root,
      ['SpiderL0_2', 'SpiderR1_2', 'SpiderL2_2', 'SpiderR3_2', 'SpiderR0_2', 'SpiderL1_2'],
      0.1,
      0,
    );
  }

  draw(fx: WoodlandFx, m: Moment): void {
    if (m.jump) {
      this.drips.clear();
      this.silk.clear();
    }
    const age = strikeAge(m);
    const swell = 0.5 + 0.5 * Math.sin(m.t * 2.1) ** 2 + (m.phase > 0.2 && age < 0 ? 1.5 : 0);
    fx.spark(this.sac.getWorldPosition(p), 0.5, 0.06 * swell, VENOM);
    this.treads.draw(fx, m);
    this.venom(fx, m);
    this.dragline(fx, m);
    if (this.blow.landed(m)) {
      p.copy(m.aim).setY(groundY(m.aim.x, m.aim.z));
      fx.ground.soak(p.x, p.z, 0.5, 0.9);
      for (let i = 0; i < 4; i++)
        fx.ground.soak(p.x + (dice(i, 1) - 0.5) * 1.6, p.z + (dice(i, 2) - 0.5) * 1.6, 0.18, 0.8);
    }
    this.splash(fx, m, age);
  }

  /** Venom beads on the fangs, falls and soaks a small dark spot. */
  private venom(fx: WoodlandFx, m: Moment) {
    if ((m.t * 0.7) % 1 < 0.02) this.drips.add(m.t, this.fangs.getWorldPosition(p), 0, 0.5);
    this.drips.each(m.t, 2.5, (age, s) => {
      const floor = groundY(s.x, s.z);
      const land = Math.sqrt(Math.max(0, s.y - floor) / 4.9);
      q.set(s.x, Math.max(floor + 0.02, s.y - 4.9 * age * age), s.z);
      if (age >= land && age - m.dt < land) fx.ground.soak(s.x, s.z, 0.14, 0.7);
      fx.drop(q, 0.06, age > land ? (age - land) / 1.5 : 0, VENOM);
    });
  }

  /** A silk line laid behind it as it walks, sagging to the ground and fading. */
  private dragline(fx: WoodlandFx, m: Moment) {
    this.silk.add(m.t, this.spinneret.getWorldPosition(p), 0, 0.09);
    let prev: { x: number; y: number; z: number } | undefined;
    this.silk.each(m.t, 5, (age, s, n) => {
      const sag = Math.min(1, age * 0.9);
      const floor = groundY(s.x, s.z) + 0.03;
      q.set(s.x, s.y + (floor - s.y) * sag, s.z);
      if (prev) {
        d.set(prev.x - q.x, prev.y - q.y, prev.z - q.z);
        const length = d.length();
        if (length > 0.01 && length < 1.5) fx.streak(q, d.divideScalar(length), length, 0.025, age / 5, SILK, n);
      }
      prev = { x: q.x, y: q.y, z: q.z };
    });
  }

  /** The bite: a violet mist, venom thrown on arcs that falls and beads, and silk snapping taut to the target. */
  private splash(fx: WoodlandFx, m: Moment, age: number) {
    if (age < 0 || age > 1.6) return;
    const u = age / 1.6;
    fx.vapour(q.copy(m.aim), 0.6 + 1.2 * u, 7, u, VENOM_MIST);
    for (let i = 0; i < 14; i++) {
      d.set(dice(i, 3) - 0.5, 0.5 + dice(i, 4), dice(i, 5) - 0.5).normalize();
      q.copy(m.aim).addScaledVector(d, 1.3 * Math.min(age, 0.5) * (0.6 + dice(i, 6)));
      q.y = Math.max(groundY(q.x, q.z) + 0.02, q.y - 4.9 * age * age);
      fx.drop(q, 0.07 + 0.05 * dice(i, 7), Math.max(0, u * 1.4 - 0.4), VENOM);
    }
    if (age > 0.25) return;
    this.fangs.getWorldPosition(p);
    for (let i = 0; i < 3; i++) {
      d.subVectors(m.aim, p).add(q.set(dice(i, 8) - 0.5, dice(i, 9) - 0.5, 0).multiplyScalar(0.3));
      const length = d.length();
      fx.streak(p, d.divideScalar(length), length, 0.03, age / 0.25, SILK, i);
    }
  }
}

export class BeetleWork implements Work {
  private readonly shell: T.Object3D;
  private readonly vents: T.Object3D[];
  private readonly pincers: Swing[];
  private readonly treads: Treads;
  private readonly blow = new Blow();

  constructor(root: T.Object3D) {
    this.shell = anchor(root, 'tripoSpine_0', [0, 0.36, -0.05]);
    this.vents = [-1, 1].map((s) => anchor(root, 'tripoSpine_0', [0.22 * s, 0.18, -0.12]));
    this.pincers = ['tripo0_Left_Limb_1', 'tripo0_Right_Limb_1'].map((b) => new Swing(anchor(root, b), 0.04, STEEL));
    this.treads = new Treads(root, ['Leg0_2', 'Leg1_2', 'Leg2_2', 'Leg3_2', 'Leg4_2', 'Leg5_2'], 0.09, 0);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    const age = strikeAge(m);
    this.treads.draw(fx, m);
    this.glint(fx, m);
    this.seep(fx, m, age);
    for (const pin of this.pincers) pin.draw(fx, m, age > -0.1 && age < 0.03, 0.12);
    if (this.blow.landed(m)) fx.ground.strike(m.aim.x, m.aim.z, 0.45, 0.4);
    spray(fx, q.copy(m.aim), age, 16, 0.7, 0.28, STEEL, 61);
    if (age >= 0 && age < 1.2) fx.vapour(p.copy(m.aim), 0.5 + 0.9 * (age / 1.2), 3, age / 1.2, [0.3, 0.42, 0.16]);
    kick(fx, p.copy(m.aim).setY(groundY(m.aim.x, m.aim.z)), age, 0.35, 970);
  }

  /** A highlight slides along the shell's crown now and then, as a sky reflection would when it turns. */
  private glint(fx: WoodlandFx, m: Moment) {
    const u = (m.t * 0.33) % 1;
    if (u > 0.22) return;
    const k = Math.sin((u / 0.22) * Math.PI);
    this.shell.getWorldPosition(p);
    p.x += (u / 0.22 - 0.5) * 0.9;
    fx.spark(p, 0.32, 0.5 * k, GLINT);
    fx.spark(p, 0.07, 3 * k, GLINT, 1);
  }

  /** Toxin seeps from the flank glands as a few slow motes and, in the windup, a sickly haze. */
  private seep(fx: WoodlandFx, m: Moment, age: number) {
    for (const [s, vent] of this.vents.entries()) {
      vent.getWorldPosition(p);
      for (let i = 0; i < 3; i++) {
        const u = (m.t * 0.3 + dice(i, s) + i / 3) % 1;
        q.set(p.x + Math.sin(u * 5 + i) * 0.1, p.y + u * 0.6, p.z + Math.cos(u * 4 + i) * 0.1);
        fx.spark(q, 0.05, 0.9 * Math.sin(u * Math.PI), TOXIN);
      }
      if (m.phase > 0.2 && age < 0)
        fx.vapour(q.copy(p).setY(p.y + 0.15), 0.4, s + 11, (m.phase * 3) % 1, [0.2, 0.32, 0.08]);
    }
  }
}

export class YakWork implements Work {
  private readonly breath: Breath;
  private readonly treads: Treads;

  constructor(root: T.Object3D) {
    this.breath = new Breath(root, 'tripoHead_2', [0.04, 0.36, 0.47], 3.4);
    this.treads = new Treads(root, ['tripo0_Left_Limb_2', 'tripo0_Right_Limb_2', 'HindL2', 'HindR2'], 0.34, 0.18);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    this.breath.draw(fx, m);
    this.treads.draw(fx, m);
  }
}
