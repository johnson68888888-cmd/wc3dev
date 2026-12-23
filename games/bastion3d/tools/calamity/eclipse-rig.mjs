// The fallen emperor's body: from where his sword is, how his trunk leans and how his wings stand to the place of every
// bone. Lengths are the art's unit, angles degrees.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { jointsOf, SIDES, skeleton } from './eclipse-bones.mjs';

const { sin, cos, min, max, PI, sign, sqrt } = Math;
const D = PI / 180;
const ONE = new Vector3(1, 1, 1);
const X = new Vector3(1, 0, 0);
const q = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * D, y * D, z * D, 'YXZ'));
const about = (axis, deg) => new Quaternion().setFromAxisAngle(axis, deg * D);
const vec = (p, m = 1) => new Vector3(p[0], p[1], p[2] * m);
/** Left hand on the hilt: this far below the right one. */
const BELOW = 0.056;

export const REST = {
  /** The whole of him: moved, turned to his left, pitched forward. */
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  bank: 0,
  /** Forward lean of hips and chest, sideways lean, twist to his left. */
  lean: 0,
  bow: 0,
  roll: 0,
  twist: 0,
  nod: 0,
  look: 0,
  /** The sword: middle of the right hand; the blade's way round (0 ahead, + to his right) and up; which way its edge
   *  looks: 0 down, 90 to his left. */
  grip: [0.12, 0.0, 0.2],
  az: 18,
  el: -52,
  cut: 0,
  /** Left hand on the hilt (1), or at `left` with its fingers along `point` (z is out to his left). */
  hold: 0,
  left: [0.1, 0.03, 0.19],
  point: [0.25, -1, -0.1],
  fist: 0.1,
  /** Legs: thigh ahead, knee bent, thigh out, foot stretched: right, then left. */
  legs: [6, 14, 2, 0, -4, 26, 2, 0],
  /** Wings, uppermost and lowest: raised, ahead, folded, curled ahead. */
  lift: [0, 0],
  fore: [0, 0],
  fold: [0, 0],
  curl: [0, 0],
  sway: 1,
  shake: 0,
};
export const WINGED = ['lift', 'fore', 'fold', 'curl'];

export class FallenEmperor {
  constructor(form) {
    this.form = form;
    this.bones = skeleton(form);
    this.j = jointsOf(form);
    this.rest = Object.fromEntries(Object.entries(this.bones).map(([n, b]) => [n, new Matrix4().setPosition(b.at)]));
  }
  /** Bone name -> its matrix from the art's space to the posed one. `t`: seconds, for what never rests. */
  pose(p, t) {
    const world = {};
    const shiver = p.shake * sin(t * 61);
    const turn = (up, name, rot) => {
      const own = this.bones[name].at;
      world[name] = up
        .clone()
        .multiply(new Matrix4().compose(own, rot, ONE))
        .multiply(new Matrix4().makeTranslation(own.clone().negate()));
      return world[name];
    };
    const { hips } = this.j;
    const at = new Vector3(p.x, p.y + 0.006 * p.sway * sin(t * 1.6), p.z);
    const root = new Matrix4()
      .makeTranslation(at)
      .multiply(new Matrix4().compose(hips, q(p.bank, p.yaw, -p.pitch), ONE))
      .multiply(new Matrix4().makeTranslation(hips.clone().negate()));
    world.Root = new Matrix4();
    const breath = 1.1 * sin(t * 1.6 - 0.6) * p.sway;
    const pelvis = turn(root, 'Hips', q(p.roll * 0.4, p.twist * 0.25, -p.lean));
    const waist = turn(pelvis, 'Waist', q(p.roll * 0.3, p.twist * 0.35, -p.bow * 0.45 + shiver * 0.3));
    const chest = turn(waist, 'Chest', q(p.roll * 0.3, p.twist * 0.4, -p.bow * 0.55 + breath + shiver * 0.5));
    turn(chest, 'Head', q(-p.roll * 0.5, p.look - p.twist * 0.6, -p.nod - breath * 0.6 - shiver));
    this.legs(p, t, turn, pelvis);
    this.wings(p, t, turn, chest);
    this.arms(p, root, chest, world);
    return world;
  }
  legs(p, t, turn, pelvis) {
    for (const [k, s] of SIDES.entries()) {
      const m = k ? -1 : 1;
      const [ahead, knee, out, foot] = p.legs.slice(k * 4, k * 4 + 4);
      const swing = 1.6 * sin(t * 1.6 - 0.9 - k * 0.7) * p.sway;
      const thigh = turn(pelvis, `Thigh${s}`, q(-m * out, 0, ahead + swing));
      const shin = turn(thigh, `Shin${s}`, q(0, 0, -knee - swing * 1.4));
      turn(shin, `Foot${s}`, q(0, 0, foot - swing * 0.6));
    }
  }
  /** Each wing goes from the root out; a joint further out follows the one before it a moment later (`p.late`). */
  wings(p, t, turn, chest) {
    const { wings } = this.form;
    for (const s of SIDES) {
      const m = s === 'R' ? 1 : -1;
      for (let w = 0; w < wings.length; w++) {
        const u = w / (wings.length - 1);
        const own = (k, late) => {
          const [a, b] = (p.late?.[late] ?? p)[k];
          return a + (b - a) * u;
        };
        const beat = (late) => p.sway * sin(t * 1.6 - u * 1.3 - late * 0.55 - (m > 0 ? 0 : 0.35));
        const name = (k) => `W${s}${w}${k}`;
        const way = (n) => {
          const b = this.bones[n];
          return b.along.clone().sub(b.at).normalize();
        };
        const ahead = (n) => way(n).cross(X).normalize();
        const flap = own('lift', 0) + 4 * beat(0);
        const base = about(ahead(name('A')), own('fore', 0) + 2 * beat(1));
        let up = turn(chest, name('A'), about(X, -m * flap).multiply(base));
        const bent = (k, deg, curl, late) => {
          const [a, b] = [way(name('ABCDE'['ABCDE'.indexOf(k) - 1])), way(name(k))];
          const side = sign(a.cross(b).x) || 1;
          const rot = about(X, side * deg + -m * 1.6 * beat(late) * late);
          return rot.multiply(about(ahead(name(k)), curl));
        };
        up = turn(up, name('B'), bent('B', -14 * own('fold', 1), own('curl', 1) * 0.35, 1));
        const wrist = up;
        const FOLD = [46, 16, 8];
        for (const [i, k] of ['C', 'D', 'E'].entries())
          up = turn(up, name(k), bent(k, FOLD[i] * own('fold', 1 + i), own('curl', 1 + i) * [0.5, 0.6, 0.6][i], 1 + i));
        for (const [i] of wings[w].inner.entries()) {
          const k = name('MN'[i]);
          const side = sign(way(name('B')).cross(way(name('C'))).x) || 1;
          const rot = about(X, side * [16, 2][i] * own('fold', 2)).multiply(about(ahead(k), own('curl', 2) * 0.5));
          turn(wrist, k, rot);
        }
      }
    }
  }
  arms(p, root, chest, world) {
    const [a, e] = [p.az * D, p.el * D];
    const blade = new Vector3(cos(e) * cos(a), sin(e), cos(e) * sin(a));
    const down = new Vector3(sin(e) * cos(a), -cos(e), sin(e) * sin(a));
    const left = new Vector3(sin(a), 0, -cos(a));
    const edge = down.multiplyScalar(cos(p.cut * D)).addScaledVector(left, sin(p.cut * D));
    // the hand holds the hilt across its palm: blade out past the first finger, knuckles where the edge looks
    const held = new Matrix4().makeBasis(blade, edge.clone().negate(), blade.clone().cross(edge.clone().negate()));
    const rot = new Quaternion().setFromRotationMatrix(root).multiply(new Quaternion().setFromRotationMatrix(held));
    const { grip } = this.j;
    const at = vec(p.grip);
    // no further out than his arm goes
    for (let i = 0; i < 6; i++) {
      const wrist = this.wristAt(at.clone().applyMatrix4(root), rot, 1);
      const top = this.shoulder(chest, 1);
      const over = wrist.distanceTo(top) - this.span() * 1.04;
      if (over <= 0) break;
      at.addScaledVector(top.sub(wrist).normalize().applyQuaternion(turnOf(root).invert()), over * 1.02);
    }
    const hand = at.clone().applyMatrix4(root);
    this.arm('R', 1, hand, rot, chest, world, p.az);
    const along = new Vector3(0, 1, 0);
    const stand = new Matrix4().makeBasis(edge.clone().cross(blade).negate(), blade, edge);
    const sword = turnOf(root).multiply(new Quaternion().setFromRotationMatrix(stand));
    world.Blade = new Matrix4()
      .compose(hand, sword, ONE)
      .multiply(new Matrix4().makeTranslation(grip.clone().negate()));
    const second = hand.clone().addScaledVector(along.applyQuaternion(sword), -BELOW);
    this.leftArm(p, root, chest, second, rot, world);
    this.close(1, 1, world);
    this.close(-1, max(p.fist, p.hold), world);
  }
  leftArm(p, root, chest, hilt, held, world) {
    // free: fingers along `point`, palm to the body
    const f = vec(p.point, -1).normalize();
    const palm = new Vector3(0.1, 0, 1).addScaledVector(f, -(0.1 * f.x + f.z)).normalize();
    const y = f.clone().negate();
    const open = new Matrix4().makeBasis(y.clone().cross(palm), y, palm);
    const loose = turnOf(root).multiply(new Quaternion().setFromRotationMatrix(open));
    const rot = loose.slerp(held, p.hold);
    const { wrist, grip } = this.j;
    const reach = vec([grip.x - wrist.x, grip.y - wrist.y, grip.z - wrist.z], -1);
    const free = vec(p.left, -1).applyMatrix4(root).add(reach.applyQuaternion(rot));
    this.arm('L', -1, free.lerp(hilt, p.hold), rot, chest, world, 0);
  }
  span() {
    const { shoulder, elbow, wrist } = this.j;
    return shoulder.distanceTo(elbow) + elbow.distanceTo(wrist);
  }
  shoulder(chest, m) {
    const s = this.j.shoulder;
    return new Vector3(s.x, s.y, s.z * m).applyMatrix4(chest);
  }
  wristAt(hold, rot, m) {
    const { wrist, grip } = this.j;
    return new Vector3(wrist.x - grip.x, wrist.y - grip.y, (wrist.z - grip.z) * m).applyQuaternion(rot).add(hold);
  }
  /** Shoulder, elbow and hand for a hand that holds the point `hold` turned by `rot`. */
  arm(s, m, hold, rot, chest, world) {
    const { shoulder, elbow, wrist } = this.j;
    const hand = this.wristAt(hold, rot, m);
    const top = this.shoulder(chest, m);
    const [a, b] = [shoulder.distanceTo(elbow), elbow.distanceTo(wrist)];
    const to = hand.clone().sub(top);
    const d = min(to.length(), (a + b) * 0.999);
    const dir = to.normalize();
    const c = min(1, max(-1, (a * a + d * d - b * b) / (2 * a * d)));
    const pole = new Vector3(-0.75, -0.45, m * 0.7).applyQuaternion(turnOf(chest));
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const joint = top
      .clone()
      .addScaledVector(dir, a * c)
      .addScaledVector(pole, a * sqrt(1 - c * c));
    const flipped = (p) => new Vector3(p.x, p.y, p.z * m);
    this.reach(`Upper${s}`, flipped(shoulder), flipped(elbow), top, joint, turnOf(chest), world);
    this.reach(`Fore${s}`, flipped(elbow), flipped(wrist), joint, hand, rot, world);
    const own = flipped(wrist);
    world[`Hand${s}`] = new Matrix4()
      .compose(hand, rot, ONE)
      .multiply(new Matrix4().makeTranslation(own.clone().negate()));
  }
  /** Lays the bone that went from `a` to `b` between two places, rolled as `like` would have it; a gap is drawn out. */
  reach(name, a, b, from, to, like, world) {
    const was = b.clone().sub(a);
    const now = to.clone().sub(from);
    const rolled = was.clone().applyQuaternion(like);
    const rot = new Quaternion().setFromUnitVectors(rolled.normalize(), now.clone().normalize()).multiply(like);
    const stretch = now.length() / was.length();
    const axis = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), was.clone().normalize());
    const m = new Matrix4().compose(from, rot.multiply(axis), new Vector3(1, stretch, 1));
    world[name] = m.multiply(new Matrix4().compose(a, axis, ONE).invert());
  }
  /** Fingers from the art's half-open hand (0) round a hilt (1); below 0 they open. */
  close(m, by, world) {
    const s = m > 0 ? 'R' : 'L';
    const { thumb, knuckle, finger } = this.j;
    const bend = (up, name, at, deg) => {
      const own = new Vector3(at.x, at.y, at.z * m);
      world[name] = world[up]
        .clone()
        .multiply(new Matrix4().compose(own, about(X, m * deg), ONE))
        .multiply(new Matrix4().makeTranslation(own.clone().negate()));
    };
    bend(`Hand${s}`, `Claw${s}`, knuckle, 14 * by);
    bend(`Claw${s}`, `Nail${s}`, finger, 52 * by);
    bend(`Hand${s}`, `Thumb${s}`, thumb, -24 * by);
  }
}
const turnOf = (m) => new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m));
