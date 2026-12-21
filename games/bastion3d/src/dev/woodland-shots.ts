// The two Thornwood shooters. Net hunter: the string snaps, a Tripo bolt flies with a faint trail, its net opens behind
// it and wraps the target, then slides to the ground. Priestess: amber gathers from the air into her palm and leaves it
// as a seed of light that bursts into pollen and leaves where it lands. Flight time is the practice target's.
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { dice } from '../fx/cards.ts';
import { prop } from '../render/prop.ts';
import { groundY } from '../world/heights.ts';
import { flutter, LEAVES } from './woodland-folk.ts';
import type { Moment, Rgb, WoodlandFx, Work } from './woodland-fx.ts';
import { Blow, strikeAge, Treads } from './woodland-kit.ts';
import { anchor } from './woodland-track.ts';

/** Seconds a bolt or a seed of light flies; the practice target recoils on the same clock. */
const SHOT_FLIGHT = 0.29;
const TRAIL: Rgb = [0.3, 0.3, 0.28];
const AMBER: Rgb = [1.6, 0.85, 0.22];
const POLLEN: Rgb = [0.9, 1.2, 0.35];
const p = new T.Vector3();
const q = new T.Vector3();
const d = new T.Vector3();
const up = new T.Vector3(0, 1, 0);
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
  private readonly from = new T.Vector3();
  private readonly blow = new Blow();
  private readonly treads: Treads;

  constructor(root: T.Object3D) {
    this.muzzle = anchor(root, 'Muzzle');
    const { geo, mat } = prop('fieldArrow', 0.62);
    geo.computeBoundingBox();
    const span = geo.boundingBox?.getSize(new T.Vector3()) ?? up;
    // lay the shaft's longest axis along +Z, the way it flies
    if (span.x >= span.y && span.x >= span.z) geo.rotateY(Math.PI / 2);
    else if (span.y >= span.z) geo.rotateX(Math.PI / 2);
    this.bolt = new T.Mesh(geo, mat);
    this.bolt.castShadow = true;
    this.bolt.visible = false;
    this.treads = new Treads(root, ['L_Foot', 'R_Foot'], 0.2, 0);
  }

  draw(fx: WoodlandFx, m: Moment): void {
    const age = strikeAge(m);
    fx.hold(this.bolt);
    this.treads.draw(fx, m);
    if (this.blow.landed(m) || (m.jump && age >= 0)) this.muzzle.getWorldPosition(this.from);
    this.bolt.visible = age >= 0 && age < SHOT_FLIGHT;
    if (age < 0) return;
    if (age < 0.4) fx.vapour(this.from, 0.25 + 0.4 * (age / 0.4), 5, age / 0.4, [0.5, 0.48, 0.44]);
    const u = Math.min(1, age / SHOT_FLIGHT);
    along(this.from, m.aim, u, 0.12, p);
    along(this.from, m.aim, Math.min(1, u + 0.02), 0.12, q);
    d.subVectors(q, p);
    if (d.lengthSq() < 1e-8) d.subVectors(m.aim, this.from);
    d.normalize();
    if (this.bolt.visible) {
      this.bolt.position.copy(p);
      this.bolt.lookAt(q.copy(p).add(d));
      fx.streak(q.copy(p).addScaledVector(d, -1.6 * u), d, 1.6 * u, 0.04, 0.3, TRAIL, 3);
    }
    this.net(fx, m, age, u);
  }

  /** The net opens behind the bolt, wraps the target on the hit, then sags to the ground and frays away. */
  private net(fx: WoodlandFx, m: Moment, age: number, u: number) {
    if (age < SHOT_FLIGHT) {
      q.copy(p).addScaledVector(d, -0.45);
      fx.net(q, 0.25 + 1.3 * u * u, d, 0, 1);
      return;
    }
    const after = age - SHOT_FLIGHT;
    if (after > 3.2) return;
    const floor = groundY(m.aim.x, m.aim.z);
    const sag = Math.min(1, Math.max(0, after - 0.9) / 0.9);
    q.copy(m.aim);
    q.y += (floor + 0.05 - q.y) * sag * sag;
    d.subVectors(m.aim, this.from).setY(0).normalize();
    d.lerp(up, sag).normalize();
    fx.net(q, 1.5 - 0.35 * Math.min(1, after * 4) + 0.3 * sag, d, Math.max(0, after - 2.2), 1);
    if (after < 0.5) {
      for (let i = 0; i < 4; i++) {
        p.set(m.aim.x + (dice(i, 1) - 0.5) * 0.8, floor + 0.2 + after, m.aim.z + (dice(i, 2) - 0.5) * 0.8);
        fx.dust(p, 0.4 + after, i + 30, after / 0.5);
      }
    }
  }
}

export class PriestessWork implements Work {
  private readonly gem: T.Object3D;
  private readonly palm: T.Object3D;
  private readonly from = new T.Vector3();
  private readonly blow = new Blow();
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
    fx.light(gather > 0 ? q : p, 0xffa63a, 2.2 + 9 * gather + 14 * Math.max(0, 1 - Math.abs(age) * 6), 7);
    this.staff(fx, m, p);
    if (gather > 0) this.gatherIn(fx, m, gather);
    if (this.blow.landed(m) || (m.jump && age >= 0)) this.palm.getWorldPosition(this.from);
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
    fx.spark(p, 0.25 + 0.45 * k, 0.3 + 1.1 * k, AMBER);
  }

  /** The seed of light in flight, then the bloom: pollen rises, a few leaves spill out and drift down. */
  private seed(fx: WoodlandFx, m: Moment, age: number) {
    if (age < SHOT_FLIGHT) {
      const u = age / SHOT_FLIGHT;
      along(this.from, m.aim, u, 0.3, p);
      along(this.from, m.aim, Math.max(0, u - 0.25), 0.3, q);
      d.subVectors(p, q);
      const length = d.length();
      if (length > 0.01) fx.streak(q, d.divideScalar(length), length, 0.12, 0.2, AMBER, 4);
      fx.spark(p, 0.35, 1.8, AMBER);
      fx.spark(p, 0.1, 4, POLLEN);
      return;
    }
    const after = age - SHOT_FLIGHT;
    if (after > 4) return;
    const u = Math.min(1, after / 1.4);
    if (u < 1) fx.spark(m.aim, 0.6 + 1.2 * u, 1.2 * (1 - u) ** 2, AMBER);
    for (let i = 0; i < 18 && u < 1; i++) {
      const a = i * 2.4;
      const r = 0.2 + 0.9 * Math.sqrt(u) * dice(i, 5);
      d.set(m.aim.x + Math.cos(a) * r, m.aim.y - 0.3 + u * (0.6 + 1.2 * dice(i, 6)), m.aim.z + Math.sin(a) * r);
      fx.spark(d, 0.05, 2 * (1 - u), i % 3 ? POLLEN : AMBER, 1.4);
    }
    if (u < 1) fx.vapour(m.aim, 0.6 + 1.2 * u, 9, u, [0.42, 0.45, 0.2]);
    for (let i = 0; i < 6; i++) {
      fall.x = m.aim.x + dice(i, 8) - 0.5;
      fall.y = m.aim.y + 0.4;
      fall.z = m.aim.z;
      flutter(fx, fall, after, i + 40, 0.12);
    }
  }
}
