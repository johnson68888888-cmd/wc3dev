// The runaway god-body posed: from where his feet and fists are, how his trunk leans and how his two unlike wings stand
// to the place of every bone. Lengths are the art's unit, angles degrees; `z` of a limb counts outwards from him.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { FLOOR, LIMBS, SIDES, skeleton, WINGS } from './engine-bones.mjs';
import { bentAt, laid, turned, turnOf } from './limb.mjs';

const { sin, PI } = Math;
const D = PI / 180;
const ONE = new Vector3(1, 1, 1);
const q = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * D, y * D, z * D, 'YXZ'));
const about = (axis, deg) => new Quaternion().setFromAxisAngle(axis, deg * D);

/** A hand: its wrist from its shoulder, the way of its fingers and of its palm. */
export const HANG = {
  at: [0.045, -0.3, 0.085],
  f: [0.1, -1, 0.1],
  p: [-0.35, 0, -1],
  /** Fingers: 0 as in the art, 1 a fist, below 0 wide open. */
  curl: 0,
  /** Elbow raised (+) and out. */
  elbow: 0,
  out: 0,
  /** 1: the wrist is `up` above the ground, whatever the shoulder does. */
  plant: 0,
  up: 0.13,
};
/** A foot from its place in the art: ahead, up, out, heel raised, toes turned out. */
export const STAND = [0, 0, 0, 0, 0];
export const REST = {
  x: 0,
  y: -0.028,
  z: 0,
  yaw: 0,
  pitch: 0,
  lean: 2,
  bow: 4,
  roll: 0,
  twist: 0,
  nod: -4,
  look: 0,
  tilt: 0,
  R: HANG,
  L: HANG,
  FR: STAND,
  FL: STAND,
  /** 1: his feet hang from him, 0: they stay where they stand. */
  hang: 0,
  /** Each wing: raised, swung ahead, spread (+) or folded, and 1 as a rail beside his breast. */
  WR: { lift: 0, fore: 0, fan: 0, rail: 0 },
  WL: { lift: 0, fore: 0, fan: 0, rail: 0 },
  /** The heart swells (+). */
  heart: 0,
  sway: 1,
  shake: 0,
  shakeL: 0,
};
const mirror = ([x, y, z], m) => new Vector3(x, y, z * m);
/** A frame with y along `f` and x along the part of `p` square to it. */
function frame(f, p) {
  const y = f.clone().normalize();
  const x = p.clone().addScaledVector(y, -p.dot(y)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
}
/** Where a wing points when it lies as a rail: along the breast, its flat side to the other one. */
const RAIL = {
  R: { arm: { lift: -46, fore: 58 }, way: [1, -0.03, -0.09], flat: [0, 0.3, 1] },
  L: { arm: { lift: -44, fore: 62 }, way: [1, -0.03, 0.1], flat: [0, 0.3, -1] },
};
export class GodBody {
  constructor() {
    this.bones = skeleton();
    this.rest = Object.fromEntries(Object.entries(this.bones).map(([n, b]) => [n, new Matrix4().setPosition(b.at)]));
    this.hands = Object.fromEntries(
      SIDES.map((s) => {
        const { wrist, fingers, palm } = LIMBS[s];
        const f = fingers[1][0].clone().sub(wrist).normalize();
        return [s, { own: frame(f, palm).invert(), palm }];
      }),
    );
  }
  /** Bone name -> its matrix from the art's space to the posed one. `t`: seconds, for what never rests. */
  pose(p, t) {
    const world = { Root: new Matrix4() };
    const shiver = p.shake * sin(t * 61);
    const turn = (up, name, rot, s = ONE) => {
      const { at } = this.bones[name];
      world[name] = up
        .clone()
        .multiply(new Matrix4().compose(at, rot, s))
        .multiply(new Matrix4().makeTranslation(at.clone().negate()));
      return world[name];
    };
    const { at: hips } = this.bones.Hips;
    const breath = p.sway * sin(t * 1.6);
    const root = new Matrix4()
      .makeTranslation(p.x, p.y + 0.004 * breath, p.z)
      .multiply(new Matrix4().compose(hips, q(0, p.yaw, -p.pitch), ONE))
      .multiply(new Matrix4().makeTranslation(hips.clone().negate()));
    const pelvis = turn(root, 'Hips', q(p.roll * 0.35, p.twist * 0.22, -p.lean));
    const waist = turn(pelvis, 'Waist', q(p.roll * 0.35, p.twist * 0.34, -p.bow * 0.45 + shiver * 0.3));
    const chest = turn(waist, 'Chest', q(p.roll * 0.3, p.twist * 0.44, -p.bow * 0.55 + 0.9 * breath + shiver * 0.5));
    const head = q(p.tilt - p.roll * 0.5, p.look - p.twist * 0.7, -p.nod - 0.5 * breath - shiver);
    turn(chest, 'Head', head);
    const big = 1 + 0.07 * p.heart;
    turn(chest, 'Heart', new Quaternion(), new Vector3(big, big, big));
    for (const [k, s] of SIDES.entries()) {
      const m = k ? -1 : 1;
      this.leg(p, s, m, pelvis, world);
      this.arm(p, s, m, root, chest, world, turn, (k ? p.shakeL + p.shake : p.shake) * sin(t * 57 + k));
      this.wing(p, s, m, chest, world, turn, t);
    }
    return world;
  }
  /** Feet stand in the clip's own place; knees go ahead and a little out. */
  leg(p, s, m, pelvis, world) {
    const { hip, knee, ankle } = LIMBS[s];
    const [ahead, up, out, heel, toes] = p[`F${s}`];
    const spin = q(0, p.yaw * p.hang, 0);
    const foot = ankle.clone().add(new Vector3(ahead, up, out * m));
    // raising the heel turns the foot about its toes
    const tip = new Vector3(0.14, FLOOR - ankle.y, 0);
    const rot = q(0, -toes * m, -heel);
    foot.add(tip).sub(tip.clone().applyQuaternion(rot));
    foot.applyQuaternion(spin).add(new Vector3(p.x, p.y, p.z).multiplyScalar(p.hang));
    rot.premultiply(spin);
    const top = hip.clone().applyMatrix4(pelvis);
    const [a, b] = [hip.distanceTo(knee), knee.distanceTo(ankle)];
    const pole = new Vector3(1, 0.1, m * (0.18 + toes * 0.012)).applyQuaternion(q(0, p.yaw * p.hang, 0));
    const mid = bentAt(top, foot, a, b, pole);
    const half = turnOf(pelvis).slerp(rot, 0.5);
    world[`Thigh${s}`] = laid(hip, knee, top, mid, turnOf(pelvis));
    world[`Shin${s}`] = laid(knee, ankle, mid, foot, half);
    world[`Foot${s}`] = new Matrix4()
      .compose(foot, rot, ONE)
      .multiply(new Matrix4().makeTranslation(ankle.clone().negate()));
  }
  arm(p, s, m, root, chest, world, turn, shiver) {
    const h = p[s];
    const { shoulder, elbow, wrist } = LIMBS[s];
    const top = shoulder.clone().applyMatrix4(chest);
    const [a, b] = [shoulder.distanceTo(elbow), elbow.distanceTo(wrist)];
    const face = turnOf(root);
    const to = mirror(h.at, m).applyQuaternion(face);
    if (to.length() > (a + b) * 0.992) to.setLength((a + b) * 0.992);
    const hand = top.clone().add(to);
    hand.y += h.plant * (FLOOR + h.up - hand.y);
    const rot = face.clone().multiply(frame(mirror(h.f, m), mirror(h.p, m)));
    rot.multiply(this.hands[s].own).multiply(q(shiver, shiver * 0.7, shiver * 1.4));
    const pole = new Vector3(-0.6, -0.35 + h.elbow, m * (0.55 + h.out)).applyQuaternion(turnOf(chest));
    const mid = bentAt(top, hand, a, b, pole);
    const upper = laid(shoulder, elbow, top, mid, turnOf(chest));
    world[`Upper${s}`] = upper;
    world[`Fore${s}`] = laid(elbow, wrist, mid, hand, turnOf(upper).slerp(rot, 0.6));
    world[`Hand${s}`] = new Matrix4()
      .compose(hand, rot, ONE)
      .multiply(new Matrix4().makeTranslation(wrist.clone().negate()));
    // the shoulder plate gives way to the arm, not all the way
    const share = turnOf(chest).invert().multiply(turnOf(upper));
    turn(chest, `Pad${s}`, new Quaternion().slerp(share, 0.42));
    this.close(s, h.curl, world);
  }
  close(s, curl, world) {
    const { fingers } = LIMBS[s];
    const { palm } = this.hands[s];
    const thumb = fingers.length - 1;
    const FULL = s === 'R' ? [82, 78] : [62, 58];
    for (const [f, [a, b]] of fingers.entries()) {
      const way = b.clone().sub(a).normalize();
      const into = f === thumb ? palm.clone().add(fingers[1][1].clone().sub(b).normalize()) : palm;
      const axis = way.clone().cross(into).normalize();
      const by = (curl < 0 ? [26, 34] : FULL).map((d) => d * curl * (f === thumb ? 0.55 : 1 - 0.05 * f));
      const up = turned(world[`Hand${s}`], a, about(axis, by[0]));
      world[`F${s}${f}`] = up;
      world[`G${s}${f}`] = turned(up, b, about(axis, by[1]));
    }
  }
  /** A wing hangs on the chest; what is further out follows a moment later (`p.late`). */
  wing(p, s, m, chest, world, turn, t) {
    const own = (k) => (p.late?.[k] ?? p)[`W${s}`];
    const beat = (k) => p.sway * sin(t * 1.6 - k * 0.7 - (m > 0 ? 0 : 0.6));
    const [first, inner] = [own(0), own(1)];
    const { arm, way, flat } = RAIL[s];
    const r = first.rail;
    const lift = first.lift * (1 - r) + arm.lift * r + 1.4 * beat(0);
    const fore = first.fore * (1 - r) + arm.fore * r;
    const name = `W${s}`;
    const up = turn(chest, name, q(-m * lift, m * fore, 0));
    const hub = this.bones[`${name}h`].at;
    const lines = WINGS[s].slice(1);
    const tip = lines[s === 'R' ? 3 : 2][2];
    const run = tip.clone().sub(hub);
    const own0 = frame(run, new Vector3(0.9, 0, m * 0.5));
    const free = turnOf(up).multiply(q(-m * (inner.lift * 0.35 + 2 * beat(1)), m * inner.fore * 0.45, 0));
    const aimed = turnOf(chest)
      .multiply(frame(new Vector3(...way), new Vector3(...flat)))
      .multiply(own0.invert());
    const rot = free.slerp(aimed, inner.rail);
    const h = new Matrix4()
      .compose(hub.clone().applyMatrix4(up), rot, ONE)
      .multiply(new Matrix4().makeTranslation(hub.clone().negate()));
    world[`${name}h`] = h;
    const plane = new Vector3(0.9, 0, m * 0.5).normalize();
    if (s === 'R') {
      // folded, all feathers lie on the longest one
      for (const [i, [n]] of lines.entries()) {
        const { fan, rail } = own(1 + (i % 3));
        const open = [38, 25, 11, 0, -7][i];
        const spread = fan * (1 - rail) - rail * 0.8;
        turnAt(h, this.bones[n].at, about(plane, open * spread + 1.5 * beat(2 + i * 0.3)), n, world);
      }
      return;
    }
    const bend = [30, 34, 26].map((d, i) => -d * own(1 + i).fan * (1 - own(1).rail));
    let last = h;
    for (const [i, k] of ['a', 'b', 'c'].entries())
      last = turnAt(last, this.bones[name + k].at, about(plane, -bend[i] - 2 * beat(1 + i)), name + k, world);
    for (const i of [0, 1])
      turnAt(h, hub, about(plane, -(bend[0] + bend[1] * [0.1, 0.6][i]) - 2 * beat(2)), `${name}${i}`, world);
  }
}
function turnAt(up, at, rot, name, world) {
  world[name] = turned(up, at, rot);
  return world[name];
}
