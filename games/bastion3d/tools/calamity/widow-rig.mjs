// The pale widow's body: from where her hands are, how she leans and how her skirt and wings hang to the place of
// every bone. Lengths are the art's unit, angles degrees.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { bentAt, heldAt, laid, palmed, turned, turnOf } from './limb.mjs';
import { SIDES, STRIPS, skeleton, stripWay, trunkOf } from './widow-bones.mjs';

const { sin, max, PI } = Math;
const D = PI / 180;
const X = new Vector3(1, 0, 0);
const DOWN = new Vector3(0, -1, 0);
const q = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * D, y * D, z * D, 'YXZ'));
const about = (axis, deg) => new Quaternion().setFromAxisAngle(axis, deg * D);
const vec = (p, m = 1) => new Vector3(p[0], p[1], p[2] * m);

export const REST = {
  /** The whole of her: moved, turned to her left, pitched forward, banked. */
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  bank: 0,
  /** Lean of the hips, bow of the chest, sideways lean, twist to her left; the head. */
  lean: 0,
  bow: 0,
  roll: 0,
  twist: 0,
  nod: 0,
  look: 0,
  tilt: 0,
  /** What she holds: middle of the right hand; which way it points (az 0 ahead, + to her right) and up; which way her
   *  knuckles look: 0 down or ahead, 90 to her left; how far it is turned round itself. */
  grip: [0.06, 0.13, 0.085],
  az: 150,
  el: 62,
  cut: 0,
  spin: 0,
  /** Above a half her right hand holds nothing and is laid like the left one, z out to her right. */
  bare: 0,
  right: [0.05, 0.03, 0.13],
  aims: [0.35, -1, 0.1],
  faces: [0.1, 0, -1],
  grasp: 0,
  /** Left hand (z is out to her left), its fingers along `point`, its palm to `palm`; how closed. */
  left: [0.05, 0.03, 0.13],
  point: [0.35, -1, 0.1],
  palm: [0.1, 0, -1],
  fist: 0,
  /** The skirt: blown ahead and to her right, spread, how much it follows a pitched body. */
  drift: [0, 0],
  flare: 0,
  trail: 0.35,
  /** Wings: raised, ahead, folded, curled ahead. */
  lift: 0,
  fore: 0,
  fold: 0,
  curl: 0,
  sway: 1,
  shake: 0,
};
export const LATE = ['drift', 'flare', 'lift', 'fore', 'fold', 'curl'];

export class PaleWidow {
  constructor(form) {
    this.form = form;
    this.bones = skeleton(form);
    // on the ground its hem must not leave it
    this.loose = form.id === 'V12' ? 0.5 : 1;
    this.arm = Object.fromEntries(Object.entries(form.arm).map(([k, p]) => [k, new Vector3(...p)]));
    this.rest = Object.fromEntries(Object.entries(this.bones).map(([n, b]) => [n, new Matrix4().setPosition(b.at)]));
  }
  /** Bone name -> its matrix from the art's space to the posed one. `t`: seconds, for what never rests. */
  pose(p, t) {
    const world = { Root: new Matrix4() };
    const shiver = p.shake * sin(t * 61);
    const { hips, waist, chest: heart, head } = trunkOf;
    const at = new Vector3(p.x, p.y + (this.form.id === 'V13' ? 0.011 * p.sway * sin(t * 1.6) : 0), p.z);
    const root = turned(new Matrix4().makeTranslation(at), hips, q(p.bank, p.yaw, -p.pitch));
    const breath = 0.9 * sin(t * 1.6 - 0.6) * p.sway;
    const pelvis = turned(root, hips, q(p.roll * 0.4, p.twist * 0.25, -p.lean));
    const loin = turned(pelvis, waist, q(p.roll * 0.3, p.twist * 0.35, -p.bow * 0.45 + shiver * 0.3));
    const chest = turned(loin, heart, q(p.roll * 0.3, p.twist * 0.4, -p.bow * 0.55 + breath + shiver * 0.5));
    const crown = turned(chest, head, q(p.tilt - p.roll * 0.5, p.look - p.twist * 0.6, -p.nod - breath * 0.6 - shiver));
    Object.assign(world, { Hips: pelvis, Waist: loin, Chest: chest, Head: crown });
    if (this.bones.Hair) {
      const back = max(-10, (p.late?.[2] ?? p).drift[0] * -0.8) - p.bow * 0.4 - p.pitch * 0.5 - p.nod * 0.5;
      world.Hair = turned(crown, this.bones.Hair.at, q(0, 0, -back + 1.5 * sin(t * 1.6 - 1.4) * p.sway));
    }
    this.skirt(p, t, pelvis, world);
    if (this.form.id === 'V13') this.wings(p, t, chest, world);
    this.arms(p, root, chest, world);
    return world;
  }
  /** Eight strips from the waist, each ring a moment later than the one above it; they hang, whatever her body does. */
  skirt(p, t, pelvis, world) {
    const { hips } = trunkOf;
    const at = hips.clone().applyMatrix4(pelvis);
    const upright = q(0, p.yaw, 0);
    const rot = upright.clone().slerp(turnOf(pelvis), p.trail);
    const base = new Matrix4()
      .compose(at, rot, new Vector3(1, 1, 1))
      .multiply(new Matrix4().makeTranslation(hips.clone().negate()));
    for (let k = 0; k < STRIPS; k++) {
      const way = stripWay(k);
      const axis = DOWN.clone().cross(way);
      let up = base;
      for (let i = 0; i < 3; i++) {
        const own = p.late?.[1 + i] ?? p;
        const blown = (own.drift[0] * way.x + own.drift[1] * way.z) * this.loose;
        const wave = sin(t * 1.6 - i * 0.9 + k * PI * 0.5) * p.sway * [0.6, 1.1, 1.6][i];
        const deg = own.flare * this.loose * [0.5, 0.35, 0.3][i] + blown * [0.35, 0.4, 0.45][i] + wave;
        up = turned(up, this.bones[`S${k}${i}`].at, about(axis, deg));
        world[`S${k}${i}`] = up;
      }
    }
  }
  /** Each wing goes from the root out; a joint further out follows the one before it a moment later (`p.late`). */
  wings(p, t, chest, world) {
    for (const s of SIDES) {
      const m = s === 'R' ? 1 : -1;
      const own = (k, late) => (p.late?.[late] ?? p)[k];
      const beat = (late) => p.sway * sin(t * 1.6 - late * 0.55);
      const turn = (up, k, rot) => {
        world[`W${s}${k}`] = turned(up, this.bones[`W${s}${k}`].at, rot);
        return world[`W${s}${k}`];
      };
      // raised about the way ahead, swept ahead about the upright, then folded in its own plane like a fan
      const raise = (deg) => about(X, -m * deg);
      const sweep = (deg) => about(new Vector3(0, 1, 0), m * deg);
      const a = turn(chest, 'A', sweep(own('fore', 0) * 0.6).multiply(raise(own('lift', 0) + 5 * beat(0))));
      const b = turn(
        a,
        'B',
        sweep(own('fore', 1) * 0.4 + own('curl', 1) * 0.3).multiply(raise(-30 * own('fold', 1) + 3 * beat(1))),
      );
      const fan = (deg, late) => raise(-deg * own('fold', late) + 2.5 * beat(late));
      const bend = (k, late) => sweep(own('curl', late) * k);
      const c = turn(b, 'C', bend(0.45, 2).multiply(fan(58, 2)));
      const d = turn(c, 'D', bend(0.45, 3).multiply(fan(12, 3)));
      turn(d, 'E', bend(0.5, 4).multiply(fan(8, 4)));
      turn(turn(b, 'M', bend(0.45, 2).multiply(fan(26, 2))), 'N', bend(0.6, 4).multiply(fan(4, 4)));
      turn(b, 'P', bend(0.35, 3).multiply(fan(8, 3)));
    }
  }
  arms(p, root, chest, world) {
    if (p.bare > 0.5) this.free(1, [p.right, p.aims, p.faces, p.grasp], root, chest, world);
    else this.hold(p, root, chest, world);
    this.free(-1, [p.left, p.point, p.palm, p.fist], root, chest, world);
  }
  /** A hand at a place, its fingers along `point` and its palm to `palm`; z is out to its own side. */
  free(m, [place, point, palm, fist], root, chest, world) {
    const f = vec(point, m).normalize();
    const to = vec(palm, m);
    to.addScaledVector(f, -to.dot(f)).normalize();
    const rot = turnOf(root).multiply(this.palmed(m, f, f.clone().cross(to).multiplyScalar(m)));
    this.reach(m > 0 ? 'R' : 'L', m, vec(place, m).applyMatrix4(root), rot, chest, world);
    this.close(m, fist, world);
    if (m > 0) world.Held = world.HandR.clone();
  }
  hold(p, root, chest, world) {
    const { along, edge, turn } = heldAt(p.az, p.el, p.cut);
    const rot = turnOf(root).multiply(this.palmed(1, edge, along));
    const { grip } = this.arm;
    const at = vec(p.grip);
    const hand = at.clone().applyMatrix4(root);
    // no further out than her arm goes
    for (let i = 0; i < 6; i++) {
      const wrist = this.wristAt(hand, rot, 1);
      const top = this.arm.shoulder.clone().applyMatrix4(chest);
      const over = wrist.distanceTo(top) - this.span() * 1.05;
      if (over <= 0) break;
      hand.addScaledVector(top.sub(wrist).normalize(), over * 1.02);
    }
    this.reach('R', 1, hand, rot, chest, world);
    const stood = turnOf(root)
      .multiply(turn)
      .multiply(about(new Vector3(0, 1, 0), p.spin));
    world.Held = new Matrix4()
      .compose(hand, stood, new Vector3(1, 1, 1))
      .multiply(new Matrix4().makeTranslation(grip.clone().negate()));
    this.close(1, 1, world);
  }
  palmed(m, f, ahead) {
    const { x, y, z } = this.arm.fingers;
    return palmed(new Vector3(x, y, z * m).normalize(), f, ahead);
  }
  span() {
    const { shoulder, elbow, wrist } = this.arm;
    return shoulder.distanceTo(elbow) + elbow.distanceTo(wrist);
  }
  wristAt(hold, rot, m) {
    const { wrist, grip } = this.arm;
    return new Vector3(wrist.x - grip.x, wrist.y - grip.y, (wrist.z - grip.z) * m).applyQuaternion(rot).add(hold);
  }
  reach(s, m, hold, rot, chest, world) {
    const [shoulder, elbow, wrist] = ['shoulder', 'elbow', 'wrist'].map((k) => {
      const { x, y, z } = this.arm[k];
      return new Vector3(x, y, z * m);
    });
    const hand = this.wristAt(hold, rot, m);
    const top = shoulder.clone().applyMatrix4(chest);
    const like = turnOf(chest);
    const pole = new Vector3(-0.35, -0.75, m * 0.6).applyQuaternion(like);
    const joint = bentAt(top, hand, shoulder.distanceTo(elbow), elbow.distanceTo(wrist), pole);
    world[`Upper${s}`] = laid(shoulder, elbow, top, joint, like);
    world[`Fore${s}`] = laid(elbow, wrist, joint, hand, like);
    world[`Hand${s}`] = turned(new Matrix4().makeTranslation(hand.clone().sub(wrist)), wrist, rot);
    // the sleeve hangs from the forearm, whichever way that points
    const own = this.bones[`Cuff${s}`].at;
    const to = own.clone().applyMatrix4(world[`Fore${s}`]);
    const hang = like.clone().slerp(turnOf(world[`Fore${s}`]), 0.25);
    world[`Cuff${s}`] = turned(new Matrix4().makeTranslation(to.sub(own)), own, hang);
  }
  /** Fingers from the art's half-open hand (0) round a hilt (1); below 0 they open. */
  close(m, by, world) {
    const s = m > 0 ? 'R' : 'L';
    for (const [up, name, deg] of [
      ['Hand', 'Claw', 34],
      ['Claw', 'Nail', 50],
    ])
      world[name + s] = turned(world[up + s], this.bones[name + s].at, about(X, m * deg * by));
  }
}
