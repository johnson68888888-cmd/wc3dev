// The bone emperor's body: from where his hands are, how his chest leans and how his fingers curl to the place of every
// bone. Lengths are the art's unit, angles degrees; a hand is told where its wrist is, where the knuckles point and
// where its back looks.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { ARM, COLUMNS, FINGERS, hemAt, ROWS, restOf, SIDES, skeleton } from './emperor-bones.mjs';

const { sin, cos, min, max, PI } = Math;
const D = PI / 180;
/** The ground under him as the art stands: the longest claws just touch it. */
export const FLOOR = -0.392;
const q = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * D, y * D, z * D, 'YXZ'));
const vec = (p) => new Vector3(p[0], p[1], p[2]);
const ONE = new Vector3(1, 1, 1);
const mirror = (p, side) => vec(side === 'R' ? p : [p[0], p[1], -p[2]]);

/** The art's own hand: wrist, knuckle direction, back of the hand. */
const OWN = {
  f: FINGERS[2][0].clone().sub(ARM[3]).normalize(),
  d: new Vector3(1, 0.35, 0.35),
};
/** Turns the art's axes into a frame of knuckles `f` and back `d`. */
function frame(f, d) {
  const y = f.clone().normalize();
  const x = d.clone().addScaledVector(y, -d.dot(y)).normalize();
  return new Matrix4().makeBasis(x, y, x.clone().cross(y));
}
export const HAND = {
  at: [0.0385, 0.025, 0.273],
  f: OWN.f.toArray(),
  d: OWN.d.toArray(),
  /** Thumb to little finger: 0 as in the art, 1 a fist, below 0 straight. */
  curl: [0, 0, 0, 0, 0],
  /** Fingers apart (+) or together. */
  spread: 0,
  /** 1: the wrist is as high as puts the longest claw on the ground, plus `up`. */
  plant: 0,
  up: 0,
  /** Elbow out (+) or in. */
  elbow: 0,
};
export const REST = {
  /** The whole of him. */
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  /** Forward lean of waist and chest, sideways lean, twist of the chest to his left. */
  lean: 0,
  bow: 0,
  roll: 0,
  twist: 0,
  nod: 0,
  look: 0,
  tilt: 0,
  /** Horns and arches: open (+). */
  crown: 0,
  /** The hem: back (+), out (+), lifted like a gust. */
  trail: 0,
  flare: 0,
  sway: 1,
  shake: 0,
  R: HAND,
  L: HAND,
};
const CURL = [70, 88, 72, 40];

export class BoneEmperor {
  constructor() {
    this.bones = skeleton();
    this.rest = Object.fromEntries(Object.entries(this.bones).map(([n, b]) => [n, restOf(b)]));
    this.hinge = FINGERS.map((j) => {
      const a = j[1].clone().sub(j[0]);
      return a.cross(j[4].clone().sub(j[3])).normalize();
    });
  }
  /**
   * Bone name -> its matrix from the art's space to the posed one, times its rest. `t`: seconds, for what never rests.
   */
  pose(p, t) {
    const world = {};
    const shiver = p.shake * sin(t * 67);
    const at = new Vector3(p.x, p.y + 0.004 * p.sway * sin(t * 1.5), p.z);
    const root = new Matrix4().compose(at, q(0, p.yaw, 0), ONE);
    const turn = (up, name, rot, s = ONE) => {
      const own = this.bones[name].at;
      const m = up.clone().multiply(new Matrix4().compose(own, rot, s));
      world[name] = m.clone().multiply(new Matrix4().makeTranslation(own.clone().negate()));
      return world[name];
    };
    world.Root = new Matrix4();
    const waist = turn(root, 'Waist', q(p.roll * 0.5, p.twist * 0.35, -p.lean + shiver * 0.4));
    const breath = 0.8 * sin(t * 1.5 - 0.5) * p.sway;
    const chest = turn(waist, 'Chest', q(p.roll * 0.5, p.twist * 0.65, -p.bow + breath + shiver * 0.6));
    turn(chest, 'Head', q(p.tilt, p.look, -p.nod - breath * 0.7 - shiver));
    for (const s of SIDES) {
      const m = s === 'R' ? 1 : -1;
      const open = p.crown + 1.6 * sin(t * 1.1 + m) * p.sway + 2 * p.shake * sin(t * 53 + m);
      turn(chest, `Horn${s}`, q(-m * open, m * open * 0.6, 0));
      turn(chest, `Arch${s}`, q(-m * open * 0.55, 0, open * 0.3));
      this.arm(p[s], s, chest, root, world, p.shake * sin(t * 59 + m));
    }
    this.robe(p, t, waist, world);
    return world;
  }
  /** Place and turn of joint `k` of finger `f` on the side `m`. */
  knuckle(f, k, joint, h, m) {
    const own = joint.clone();
    const axis = this.hinge[f].clone();
    if (m < 0) {
      own.z *= -1;
      axis.set(-axis.x, -axis.y, axis.z);
    }
    const curl = h.curl[f];
    const most = curl < 0 ? [34, 30, 24, 22][k] : CURL[k] * (f ? 1 : 0.62);
    const rot = new Quaternion().setFromAxisAngle(axis, curl * most * D);
    const fan = -m * h.spread * [-26, -11, -2, 7, 17][f] * D;
    if (!k) rot.premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), fan));
    return [own, rot];
  }
  /** Finger bones of a hand whose matrix is `hand`. */
  fingers(h, s, hand, world) {
    const m = s === 'R' ? 1 : -1;
    let low = 9;
    for (const [f, joints] of FINGERS.entries()) {
      let up = hand;
      for (let k = 0; k < 4; k++) {
        const [own, rot] = this.knuckle(f, k, joints[k], h, m);
        up = up
          .clone()
          .multiply(new Matrix4().compose(own, rot, ONE))
          .multiply(new Matrix4().makeTranslation(own.clone().negate()));
        world[`F${s}${f}${k}`] = up;
      }
      const tip = joints[4].clone();
      tip.z *= m;
      low = min(low, tip.applyMatrix4(up).y);
    }
    return low;
  }
  arm(h, s, chest, root, world, shiver) {
    const own = mirror(ARM[3].toArray(), s);
    const base = frame(mirror(OWN.f.toArray(), s), mirror(OWN.d.toArray(), s));
    const rot = new Quaternion().setFromRotationMatrix(frame(mirror(h.f, s), mirror(h.d, s)).multiply(base.invert()));
    rot.multiply(q(shiver, 0, shiver * 1.5));
    const wrist = mirror(h.at, s);
    const place = () =>
      root
        .clone()
        .multiply(new Matrix4().compose(wrist, rot, ONE))
        .multiply(new Matrix4().makeTranslation(own.clone().negate()));
    if (h.plant > 0) {
      const low = this.fingers(h, s, place(), {});
      wrist.y += h.plant * (FLOOR - low) + h.up;
    }
    const hand = place();
    world[`Hand${s}`] = hand;
    this.fingers(h, s, hand, world);
    this.bend(h, s, chest, wrist.applyMatrix4(root), world);
    // the cuff hangs between the forearm and the hand
    const fore = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(world[`Reach${s}`]));
    const mid = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(hand)).slerp(fore, 0.45);
    world[`Cuff${s}`] = new Matrix4()
      .compose(wrist, mid, ONE)
      .multiply(new Matrix4().makeTranslation(own.clone().negate()));
  }
  /** Shoulder to wrist: two bones and an elbow that stays out and back; what is missing the forearm is drawn out. */
  bend(h, s, chest, wrist, world) {
    const m = s === 'R' ? 1 : -1;
    const joint = (k) => mirror(ARM[k].toArray(), s);
    const top = joint(0).applyMatrix4(chest);
    const a = ARM[0].distanceTo(ARM[1]);
    const b = ARM[1].distanceTo(ARM[3]);
    const to = wrist.clone().sub(top);
    const d = to.length();
    const long = max(1, (d * 1.015 - a) / b);
    const fore = b * long;
    const near = max(d, Math.abs(fore - a) + 0.004);
    const c = min(1, max(-1, (a * a + near * near - fore * fore) / (2 * a * near)));
    const dir = to.clone().normalize();
    const pole = new Vector3(-0.55, 0.35 + h.elbow * 0.5, m * (0.8 + h.elbow));
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = top
      .clone()
      .addScaledVector(dir, a * c)
      .addScaledVector(pole, a * Math.sqrt(1 - c * c));
    this.stretch(`Upper${s}`, top, elbow, world);
    const mid = elbow
      .clone()
      .lerp(wrist, ARM[1].distanceTo(ARM[2]) / (ARM[1].distanceTo(ARM[2]) + ARM[2].distanceTo(ARM[3])));
    this.stretch(`Fore${s}`, elbow, mid, world);
    this.stretch(`Reach${s}`, mid, wrist, world);
  }
  stretch(name, from, to, world) {
    const { at, along } = this.bones[name];
    const was = along.clone().sub(at);
    const now = to.clone().sub(from);
    const rest = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), was.clone().normalize());
    const rot = new Quaternion().setFromUnitVectors(was.clone().normalize(), now.clone().normalize()).multiply(rest);
    const m = new Matrix4().compose(from, rot, new Vector3(1, now.length() / was.length(), 1));
    world[name] = m.multiply(this.rest[name].clone().invert());
  }
  /** No hem goes into the ground: a column that would is swept back until it lies on it. */
  robe(p, t, waist, world) {
    for (let c = 0; c < COLUMNS; c++)
      for (let swept = 0; swept < 66; swept += 5) if (this.column(p, t, waist, world, c, swept) > FLOOR + 0.012) break;
  }
  column(p, t, waist, world, c, swept) {
    const a = (c / COLUMNS) * 2 * PI;
    const [ahead, side] = [cos(a), sin(a)];
    let up = waist;
    for (let r = 0; r < ROWS; r++) {
      const wave = p.sway * (0.8 + r) * sin(t * 1.7 - r * 0.8 + c * 1.9);
      // cloth in front is held off by the legs he does not have: it follows the lean less than the train behind
      const back = (r ? p.trail * [0, 0.32, 0.36, 0.32][r] : p.lean * 0.75) + swept * [0.4, 0.5, 0.3, -0.1][r];
      const out = p.flare * [0.5, 0.35, 0.3, 0.3][r];
      up = turn4(
        up,
        this.bones[`Robe${c}${r}`].at,
        q(-(out + wave * 0.6) * side, 0, (out + wave * 0.5) * ahead - back),
      );
      world[`Robe${c}${r}`] = up;
    }
    return hemAt(c, ROWS).applyMatrix4(up).y;
  }
}
function turn4(up, own, rot) {
  return up
    .clone()
    .multiply(new Matrix4().compose(own, rot, ONE))
    .multiply(new Matrix4().makeTranslation(own.clone().negate()));
}
