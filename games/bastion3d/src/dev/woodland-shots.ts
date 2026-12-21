// The two Thornwood shooters. Net hunter: the string snaps and a heavy Tripo bolt flies flat and bites into what it
// hits; only as his skill is it lobbed with the net rolled round it. Priestess: amber gathers from the air into her
// palm and leaves it as a lit seed that shatters into shards and pollen, and flowers open where it broke. Flight time
// is the practice target's.
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { NET_CAST } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import { flutter, LEAVES } from './woodland-folk.ts';
import type { Moment, Rgb, WoodlandFx, Work } from './woodland-fx.ts';
import { Blow, strikeAge, Treads } from './woodland-kit.ts';
import { NetCast } from './woodland-net.ts';
import { boltPiece } from './woodland-props.ts';
import { anchor, History } from './woodland-track.ts';

/** Seconds a bolt or a seed of light flies; the practice target recoils on the same clock. */
const SHOT_FLIGHT = 0.29;
const TRAIL: Rgb = [0.42, 0.42, 0.4];
const AMBER: Rgb = [1.35, 0.62, 0.12];
const POLLEN: Rgb = [1.1, 0.95, 0.3];
const JOINTS = 6;
/** Seconds the flowers last where a seed broke. */
const BED = 3;
const p = new T.Vector3();
const q = new T.Vector3();
const d = new T.Vector3();
const fall = { x: 0, y: 0, z: 0 };

/** Where a shot from `from` to `to` is after `u` of its flight, on a shallow arc. */
function along(from: T.Vector3, to: T.Vector3, u: number, lift: number, out: T.Vector3): T.Vector3 {
  out.lerpVectors(from, to, u);
  out.y += lift * 4 * u * (1 - u);
  return out;
}

export class HunterWork implements Work {
  private readonly muzzle: T.Object3D;
  private readonly bolt: T.Mesh;
  private readonly net = new NetCast();
  private readonly end = new T.Vector3();
  private readonly from = new T.Vector3();
  private readonly blow = new Blow();
  private readonly treads: Treads;

  constructor(root: T.Object3D) {
    this.muzzle = anchor(root, 'Muzzle');
    this.bolt = new T.Mesh(boltPiece.geo, boltPiece.mat);
    this.bolt.scale.setScalar(1.05);
    this.bolt.castShadow = true;
    this.bolt.visible = false;
    this.treads = new Treads(root, ['L_Foot', 'R_Foot'], 0.2, 0);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    const skill = m.cast >= 0;
    const age = skill ? m.cast - STRIKE_PHASE * m.duration : strikeAge(m);
    fx.hold(this.bolt);
    fx.hold(this.net.mesh);
    this.treads.draw(fx, m);
    if (this.blow.landed(m) || (m.jump && age >= 0)) this.muzzle.getWorldPosition(this.from);
    if (age < 0) return;
    // with nothing standing there the shot comes down into the soil
    this.end.copy(m.aim);
    if (skill || !m.target) this.end.y = groundY(m.aim.x, m.aim.z) + 0.12;
    this.snap(fx, age);
    const flight = skill ? NET_CAST.flight : SHOT_FLIGHT;
    this.fly(fx, age / flight, skill ? NET_CAST.lift : 0.12);
    if (skill)
      this.net.draw(fx, this.bolt.position, this.end, age, m.target ? (m.aim.y - groundY(m.aim.x, m.aim.z)) / 0.73 : 0);
    else if (age > flight) this.bite(fx, age - flight, m.target);
  }

  /** The string's kick: a tight knock of dust off the bow, gone at once. */
  private snap(fx: WoodlandFx, age: number) {
    if (age < 0.25) fx.vapour(this.from, 0.18 + 0.3 * (age / 0.25), 5, age / 0.25, [0.34, 0.32, 0.29]);
  }

  /** The bolt at `u` of its flight with the air closing behind it; past 1 it stays stuck where it hit. */
  private fly(fx: WoodlandFx, u: number, lift: number) {
    const head = Math.min(1, u);
    along(this.from, this.end, head, lift, p);
    along(this.from, this.end, head - 0.02, lift, q);
    d.subVectors(p, q).normalize();
    this.bolt.visible = true;
    this.bolt.position.copy(p).addScaledVector(d, -0.36);
    this.bolt.lookAt(q.copy(this.bolt.position).add(d));
    const span = 0.55;
    for (let i = 0; i < JOINTS; i++) {
      const a = head - (span * (i + 1)) / JOINTS;
      const b = head - (span * i) / JOINTS;
      if (b <= 0) break;
      along(this.from, this.end, Math.max(0, a), lift, q);
      along(this.from, this.end, b, lift, p);
      d.subVectors(p, q);
      const length = d.length();
      if (length < 1e-3) break;
      fx.ribbon(q, d.divideScalar(length), length, 0.09, (u - a) / span, (u - b) / span, TRAIL);
    }
  }

  /** What the point throws up: chips off the target, or a spurt of soil where it buried itself. */
  private bite(fx: WoodlandFx, age: number, target: boolean) {
    if (age > 1.6) return;
    const u = age / 0.5;
    for (let i = 0; i < 3; i++) {
      q.set(dice(i, 1) - 0.5, dice(i, 2) * 0.7, dice(i, 3) - 0.5);
      fx.dust(q.multiplyScalar(0.3 + 0.7 * u).add(this.end), 0.22 + 0.4 * u, i + 30, u);
    }
    if (!target) {
      for (let i = 0; i < 6; i++) fx.toss(this.end, i, 91, age, 0.7, 0.45, 0.13, 0);
      return;
    }
    for (let i = 0; i < 6; i++) fx.toss(this.end, i, 91, age, 0.9, 0.25, 0.16, 0, fx.props.bark);
  }
}

/** What a seed leaves at `s`: amber shards fly off, land and lose their light, and a few flowers push up through the
 *  ground, open and brown. */
function bed(fx: WoodlandFx, s: { x: number; y: number; z: number }, age: number, n: number) {
  if (age < 0) return;
  const glow = 0.08 + 0.8 * Math.exp(-age * 2.2);
  for (let i = 0; i < 9; i++) fx.toss(q.set(s.x, s.y, s.z), i, n, age, 1.3, 0.55, 0.3, glow, fx.props.shard);
  for (let i = 0; i < 5; i++) {
    const u = (age - 0.12 - 0.09 * i) / 0.42;
    if (u <= 0) continue;
    const a = i * 1.31 + dice(i, n) * 0.8;
    const out = 0.35 + 0.65 * dice(i, n + 1);
    const x = s.x + Math.cos(a) * out;
    const z = s.z + Math.sin(a) * out;
    const old = Math.max(0, age - 1.5) / (BED - 1.5);
    const open = u < 1 ? 1 - (1 - u) ** 3 + 0.15 * Math.sin(u * Math.PI) : 1;
    const size = (0.45 + 0.4 * dice(i, n + 2)) * open;
    const wide = size * (0.35 + 0.65 * open) * (1 - 0.45 * old);
    const y = groundY(x, z) - size * (0.12 + 0.9 * old ** 3);
    fx.props.bloom.push(x, y, z, wide, size, wide, a * 2, 0.25 * Math.cos(a) + 0.5 * old, 0.2, 1 - old);
  }
}

export class PriestessWork implements Work {
  private readonly gem: T.Object3D;
  private readonly palm: T.Object3D;
  private readonly from = new T.Vector3();
  private readonly blow = new Blow();
  /** Where seeds broke: the shards and flowers there outlive the clip. */
  private readonly beds = new History(3);
  private readonly treads: Treads;

  constructor(root: T.Object3D) {
    this.gem = anchor(root, 'Amber');
    this.palm = anchor(root, 'PalmLight');
    this.treads = new Treads(root, ['L_Foot', 'R_Foot'], 0.2, 0);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    const age = strikeAge(m);
    const gather = m.phase > 0.12 && age < 0 ? (m.phase - 0.12) / (STRIKE_PHASE - 0.12) : 0;
    this.treads.draw(fx, m);
    this.gem.getWorldPosition(p);
    this.palm.getWorldPosition(q);
    fx.light(gather > 0 ? q : p, 0xffa63a, 1.6 + 4 * gather + 5 * Math.max(0, 1 - Math.abs(age) * 6), 6);
    this.staff(fx, m, p);
    if (gather > 0) this.gatherIn(fx, m, gather);
    if (m.jump) this.beds.clear();
    if (this.blow.landed(m) || (m.jump && age >= 0)) {
      this.palm.getWorldPosition(this.from);
      this.beds.add(m.t - age, m.aim);
    }
    this.beds.each(m.t, SHOT_FLIGHT + BED, (a, s, n) => bed(fx, s, a - SHOT_FLIGHT, n));
    if (age >= 0) this.seed(fx, m, age);
  }

  /** The amber breathes: motes leave the stone and climb a little way along the staff. */
  private staff(fx: WoodlandFx, m: Moment, gem: T.Vector3) {
    for (let i = 0; i < 4; i++) {
      const u = (m.t * 0.35 + i / 4 + dice(i, 7) * 0.2) % 1;
      d.set(gem.x + Math.sin(u * 6 + i) * 0.08, gem.y + u * 0.55, gem.z + Math.cos(u * 6 + i) * 0.08);
      fx.spark(d, 0.04, 1.4 * Math.sin(u * Math.PI), AMBER, 1.4);
    }
  }

  /** Light and leaves are pulled in from the air round her and spiral into the palm. */
  private gatherIn(fx: WoodlandFx, m: Moment, k: number) {
    this.palm.getWorldPosition(p);
    for (let i = 0; i < 20; i++) {
      const u = (m.t * (0.8 + 0.4 * dice(i, 1)) + dice(i, 2)) % 1;
      const r = (1 - u) ** 1.3 * (0.6 + 1.1 * dice(i, 3));
      const a = i * 2.4 + u * 3.5;
      const h = (dice(i, 4) - 0.4) * r * 1.2;
      d.set(p.x + Math.cos(a) * r, p.y + h, p.z + Math.sin(a) * r);
      if (i % 5 === 0) fx.leaf(d, 0.09, i * 2, a * 2, 1 - k, LEAVES[i % 3]);
      else fx.spark(d, 0.045, 2.2 * k * u, i % 2 ? AMBER : POLLEN, 1.3);
    }
    fx.spark(p, 0.12 + 0.16 * k, 0.4 + 0.9 * k, AMBER);
  }

  /** The seed in flight, then the burst: pollen rises, a few leaves spill out and drift down. */
  private seed(fx: WoodlandFx, m: Moment, age: number) {
    if (age < SHOT_FLIGHT) {
      const u = age / SHOT_FLIGHT;
      along(this.from, m.aim, u, 0.3, p);
      along(this.from, m.aim, Math.max(0, u - 0.25), 0.3, q);
      d.subVectors(p, q);
      const length = d.length();
      if (length > 0.01) fx.streak(q, d.divideScalar(length), length, 0.1, 0.2, AMBER, 4);
      fx.spark(p, 0.34, 0.5, AMBER);
      const turn = age * 13;
      fx.props.seed.push(p.x, p.y - 0.2, p.z, 0.44, 0.44, 0.44, turn, 0.5 * Math.sin(turn * 0.6), 0.3, 1.3);
      return;
    }
    const after = age - SHOT_FLIGHT;
    if (after > 4) return;
    const u = Math.min(1, after / 1.4);
    if (u < 1) fx.spark(m.aim, 0.4 + 0.5 * u, 0.55 * (1 - u) ** 3, AMBER);
    for (let i = 0; i < 22 && u < 1; i++) {
      const a = i * 2.4;
      const r = (0.15 + 0.9 * Math.sqrt(u)) * dice(i, 5);
      d.set(
        m.aim.x + Math.cos(a) * r,
        m.aim.y - 0.45 + 0.6 * dice(i, 7) + u * (0.6 + 1.2 * dice(i, 6)),
        m.aim.z + Math.sin(a) * r,
      );
      fx.spark(d, 0.025 + 0.03 * dice(i, 9), 1.8 * (1 - u), i % 3 ? POLLEN : AMBER, 1.3);
    }
    for (let i = 0; i < 6; i++) {
      fall.x = m.aim.x + dice(i, 8) - 0.5;
      fall.y = m.aim.y + 0.4;
      fall.z = m.aim.z;
      flutter(fx, fall, after, i + 40, 0.12);
    }
  }
}
