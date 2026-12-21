// The Thornwood's beasts. Boar: breath, pawing and a charge that throws the ground. Spider: venom that drips, soaks
// and splashes, and silk it trails. Beetle: seeping toxin and the clamp of its pincers.
// Yak: breath and hoof dust only.
import * as T from 'three/webgpu';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { EARTH, type Moment, type Rgb, type WoodlandFx, type Work } from './woodland-fx.ts';
import { Blow, Breath, Swing, strikeAge, Treads } from './woodland-kit.ts';
import { splatter } from './woodland-thorns.ts';
import { anchor, History } from './woodland-track.ts';
import { WebPatch } from './woodland-web.ts';

const IVORY: Rgb = [0.5, 0.47, 0.4];
const VENOM: Rgb = [0.1, 0.024, 0.15];
/** Dust off damp dark soil. */
const LOAM: Rgb = [0.1, 0.082, 0.066];
const VENOM_MIST: Rgb = [0.2, 0.11, 0.26];
const SILK: Rgb = [0.55, 0.56, 0.6];
const TOXIN: Rgb = [0.5, 0.9, 0.12];
const STEEL: Rgb = [1.5, 1.25, 0.8];
const q = new T.Vector3();
const p = new T.Vector3();
const d = new T.Vector3();
const DOWN = new T.Vector3(0, -1, 0);

/** A spray from `at` (not `q` or `d`) on arcs: `n` motes, `reach` metres, lasting `life`, light `c`. */
function spray(fx: WoodlandFx, at: T.Vector3, age: number, n: number, reach: number, life: number, c: Rgb, k: number) {
  if (age < 0 || age > life) return;
  const u = age / life;
  for (let i = 0; i < n; i++) {
    d.set(dice(i, k) - 0.5, 0.25 + dice(i, k + 1), dice(i, k + 2) - 0.5).normalize();
    q.copy(at).addScaledVector(d, reach * Math.sqrt(u) * (0.5 + dice(i, k + 3)));
    q.y -= 3 * age * age;
    fx.spark(q, 0.022 + 0.02 * dice(i, k + 4), 2 * (1 - u), c, 2.2);
  }
}

/** Earth thrown out low round `at` (not `d`), `r` metres. */
function kick(fx: WoodlandFx, at: T.Vector3, age: number, r: number, k: number) {
  if (age < 0 || age > 1.4) return;
  const u = age / 1.4;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + dice(k, i);
    d.set(at.x + Math.cos(a) * r * (0.4 + u), at.y + r * (0.2 + 0.6 * u), at.z + Math.sin(a) * r * (0.4 + u));
    fx.dust(d, r * (0.7 + 1.1 * u), k + i, u, EARTH);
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
    // the charge drags a skid of dust behind it, then the hit throws soil
    if (age > -0.45 && age < 0) kick(fx, this.breath.nose.getWorldPosition(q).setY(p.y), age + 0.45, 0.4, 900);
    kick(fx, p, age, 0.55, 940);
    for (let i = 0; i < 11; i++) fx.toss(p, i, 51, age, 1.4, 0.6, 0.17, 0);
  }
}

/** Solid venom from a bite at `s`: one thick clot slumps wide on the ground, gobs fly off it, land and dry. */
function clots(fx: WoodlandFx, s: { x: number; y: number; z: number }, age: number, n: number) {
  const wet = Math.max(0, 1 - age / 2.2);
  for (let i = 0; i < 9; i++) fx.toss(q.set(s.x, s.y, s.z), i, n, age, 1.5, 0.7, 0.24, wet, fx.props.gob);
  const spread = 1 - Math.exp(-age * 7);
  const size = 0.35 + 0.85 * spread;
  const sunk = Math.max(0, age - 1.5) / 0.9;
  const y = groundY(s.x, s.z) - size * 0.16 * sunk;
  fx.props.venom.push(s.x, y, s.z, size, size * (1.9 - 0.9 * spread), size, dice(n, 9) * 6.28, 0, 0, wet);
}

export class SpiderWork implements Work {
  private readonly fangs: T.Object3D;
  private readonly sac: T.Object3D;
  private readonly spinneret: T.Object3D;
  private readonly drips = new History(12);
  private readonly silk = new History(64);
  private readonly web = new WebPatch();
  /** Bites taken: the clots there outlive the clip. */
  private readonly bites = new History(3);
  private readonly blow = new Blow();
  private readonly root: T.Object3D;
  private readonly was = new T.Vector3();
  private readonly treads: Treads;

  constructor(root: T.Object3D) {
    this.root = root;
    this.fangs = anchor(root, 'bone_1', [0, 0.14, 0.3]);
    this.sac = anchor(root, 'bone_25', [0, 0.42, -0.14]);
    this.spinneret = anchor(root, 'bone_26', [0, 0.42, -0.34]);
    this.treads = new Treads(
      root,
      ['SpiderL0_2', 'SpiderR1_2', 'SpiderL2_2', 'SpiderR3_2', 'SpiderR0_2', 'SpiderL1_2'],
      0.18,
      0,
      LOAM,
    );
  }

  draw(fx: WoodlandFx, m: Moment): void {
    if (m.jump) {
      this.drips.clear();
      this.silk.clear();
      this.web.clear();
      this.bites.clear();
    }
    const age = strikeAge(m);
    if (this.blow.landed(m) || (m.jump && age >= 0)) {
      this.web.bite(m.t, age, m.aim);
      this.bites.add(m.t - age, m.aim);
    }
    this.web.draw(fx, m.t, m.target ? 0.5 : 0);
    this.bites.each(m.t, 2.4, (a, s, n) => clots(fx, s, a, n));
    const swell = 0.5 + 0.5 * Math.sin(m.t * 2.1) ** 2 + (m.phase > 0.2 && age < 0 ? 1.5 : 0);
    fx.spark(this.sac.getWorldPosition(p), 0.5, 0.18 * swell, VENOM);
    this.treads.draw(fx, m);
    this.venom(fx, m);
    this.dragline(fx, m);
    this.puddle(fx, m, age);
    this.splash(fx, m, age);
  }

  /** Venom creeps outward from the bite over a second and a half; a few thrown gobs join it where they come down. */
  private puddle(fx: WoodlandFx, m: Moment, age: number) {
    if (age < 0 || age > 1.6 || m.jump) return;
    const u = age / 1.6;
    const gain = Math.min(1, m.dt * 5);
    fx.ground.soak(m.aim.x, m.aim.z, 0.2 + 0.62 * Math.sqrt(u), 0.95 - 0.3 * u, gain);
    for (let i = 0; i < 5; i++) {
      if (age < 0.25 + 0.1 * i) break;
      const a = i * 1.3 + dice(i, 1);
      const r = 0.6 + 0.45 * dice(i, 2);
      fx.ground.soak(m.aim.x + Math.cos(a) * r, m.aim.z + Math.sin(a) * r, 0.24 + 0.2 * u * dice(i, 3), 0.6, gain);
    }
  }

  /** Venom beads on the fangs, falls and soaks a small dark spot. */
  private venom(fx: WoodlandFx, m: Moment) {
    if ((m.t * 0.7) % 1 < 0.02) this.drips.add(m.t, this.fangs.getWorldPosition(p), 0, 0.5);
    this.drips.each(m.t, 2.5, (age, s) => {
      const floor = groundY(s.x, s.z);
      const land = Math.sqrt(Math.max(0, s.y - floor) / 4.9);
      q.set(s.x, Math.max(floor + 0.02, s.y - 4.9 * age * age), s.z);
      if (age < land) {
        fx.fling(q, DOWN, 0.05, 1 + Math.min(2, age * 6), VENOM);
        return;
      }
      if (age - m.dt < land) fx.ground.soak(s.x, s.z, 0.14, 0.7);
      fx.drop(q, 0.07, (age - land) / 1.5, VENOM);
    });
  }

  /** A silk line laid behind it only while it walks, sagging to the ground and fading. */
  private dragline(fx: WoodlandFx, m: Moment) {
    if (this.was.distanceToSquared(this.root.position) > 1e-6)
      this.silk.add(m.t, this.spinneret.getWorldPosition(p), 0, 0.09);
    this.was.copy(this.root.position);
    let prev: { x: number; y: number; z: number } | undefined;
    let young = 0;
    this.silk.each(m.t, 5, (age, s) => {
      const sag = Math.min(1, age * 0.9);
      const floor = groundY(s.x, s.z) + 0.03;
      q.set(s.x, s.y + (floor - s.y) * sag, s.z);
      if (prev) {
        d.set(prev.x - q.x, prev.y - q.y, prev.z - q.z);
        const length = d.length();
        if (length > 0.01 && length < 1.5)
          fx.ribbon(q, d.divideScalar(length), length, 0.025, age / 5, young / 5, SILK);
      }
      prev = { x: q.x, y: q.y, z: q.z };
      young = age;
    });
  }

  /** The bite: thick venom thrown on arcs in strings that draw out as they fly, a thin fume, silk snapping taut. */
  private splash(fx: WoodlandFx, m: Moment, age: number) {
    if (age < 0 || age > 1.6) return;
    const u = age / 1.6;
    fx.vapour(q.copy(m.aim).setY(m.aim.y + 0.2 * u), 0.4 + 0.8 * u, 7, u, VENOM_MIST);
    splatter(fx, m.aim, age, 12, 1.7, 0.75, 3, VENOM);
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
  private readonly vents: T.Object3D[];
  private readonly pincers: Swing[];
  private readonly treads: Treads;
  private readonly blow = new Blow();

  constructor(root: T.Object3D) {
    this.vents = [-1, 1].map((s) => anchor(root, 'tripoSpine_0', [0.22 * s, 0.18, -0.12]));
    this.pincers = ['tripo0_Left_Limb_1', 'tripo0_Right_Limb_1'].map((b) => new Swing(anchor(root, b), 0.04, STEEL));
    this.treads = new Treads(root, ['Leg0_2', 'Leg1_2', 'Leg2_2', 'Leg3_2', 'Leg4_2', 'Leg5_2'], 0.09, 0);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    const age = strikeAge(m);
    this.treads.draw(fx, m);
    this.seep(fx, m, age);
    for (const pin of this.pincers) pin.draw(fx, m, age > -0.1 && age < 0.03, 0.12);
    if (this.blow.landed(m)) fx.ground.strike(m.aim.x, m.aim.z, 0.45, 0.4);
    spray(fx, m.aim, age, 9, 0.4, 0.2, STEEL, 61);
    if (age >= 0 && age < 1.2) fx.vapour(p.copy(m.aim), 0.3 + 0.6 * (age / 1.2), 3, age / 1.2, [0.16, 0.23, 0.08]);
    kick(fx, p.copy(m.aim).setY(groundY(m.aim.x, m.aim.z)), age, 0.35, 970);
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
