// The widow's retinue, two men of one build: skeleton, skinning and body. Lengths are the art's unit, +x ahead, +y up,
// +z to the right; `loose` cloth hangs behind and before the legs and is not part of them.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { bentAt, heldAt, laid, palmed, turned, turnOf } from './limb.mjs';

const { sin, min, max, abs, PI } = Math;
const D = PI / 180;
const v3 = (p) => new Vector3(...p);
const q = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * D, y * D, z * D, 'YXZ'));
const smooth = (a, b, x) => {
  const u = min(1, max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** `edge`: beside it, by height, everything is arm. `leg`: how thick a leg is. `tail`: heights the cloth behind
 *  hangs from and bends at; `back`: behind this x it is that cloth. */
export const MEN = {
  R21: {
    id: 'R21',
    ahead: 0.035,
    floor: -0.49,
    shoulder: [-0.005, 0.3, 0.125],
    elbow: [0, 0.15, 0.165],
    wrist: [0.025, 0.03, 0.208],
    grip: [0.04, -0.03, 0.2],
    thigh: [0.02, -0.05, 0.065],
    knee: [0.012, -0.25, 0.104],
    ankle: [-0.007, -0.43, 0.125],
    head: [0, 0.34, 0],
    edge: [0.104, 0.122, 0.17],
    leg: 0.052,
    tail: [0.27, 0.0],
    back: (y) => (y > 0.24 ? -0.09 : -0.05),
    held: 0.62,
  },
  R22: {
    id: 'R22',
    ahead: 0.045,
    floor: -0.49,
    shoulder: [0, 0.31, 0.1],
    elbow: [0.005, 0.18, 0.15],
    wrist: [0.04, 0.07, 0.205],
    grip: [0.055, 0.015, 0.212],
    thigh: [0.012, -0.04, 0.05],
    knee: [-0.006, -0.25, 0.068],
    ankle: [-0.013, -0.43, 0.085],
    head: [0, 0.335, 0],
    edge: [0.09, 0.1, 0.152],
    leg: 0.036,
    tail: [0.03, -0.2],
    back: () => -0.055,
    held: 0.3,
  },
};
const TRUNK = { hips: [0.01, 0.0, 0], waist: [0.01, 0.06, 0], chest: [0.005, 0.15, 0] };
export const REST = {
  x: 0,
  y: 0,
  yaw: 0,
  lean: 0,
  bow: 0,
  twist: 0,
  roll: 0,
  nod: 0,
  look: 0,
  /** Right hand: with a sword as in widow-rig.mjs, or free like the left one. */
  grip: [0.1, -0.02, 0.2],
  az: 20,
  el: -50,
  cut: 0,
  right: null,
  left: [0.03, -0.02, 0.21],
  point: [0.2, -1, 0.05],
  palm: [0, 0, -1],
  /** Feet, right and left: ahead of where they stand, off the ground, heel up. */
  feet: [0.03, 0, 0, -0.04, 0, 0],
  /** Cloth behind, blown back; cloth before, blown ahead. */
  tail: 0,
  lap: 0,
  sway: 1,
};
function retinueBones(man) {
  const m = (p, s) => new Vector3(p[0], p[1], p[2] * s);
  const out = {
    Root: { at: new Vector3() },
    Hips: { up: 'Root', at: v3(TRUNK.hips) },
    Waist: { up: 'Hips', at: v3(TRUNK.waist) },
    Chest: { up: 'Waist', at: v3(TRUNK.chest) },
    Head: { up: 'Chest', at: v3(man.head) },
    TailA: { up: 'Root', at: v3([-0.05, man.tail[0], 0]) },
    TailB: { up: 'TailA', at: v3([-0.08, man.tail[1], 0]) },
    Lap: { up: 'Root', at: v3([0.05, 0.02, 0]) },
    Held: { up: 'Root', at: v3(man.grip), along: v3(man.grip).add(v3([0, man.held, 0])) },
  };
  for (const [s, side] of [
    ['R', 1],
    ['L', -1],
  ])
    for (const [name, joint] of [
      ['Upper', 'shoulder'],
      ['Fore', 'elbow'],
      ['Hand', 'wrist'],
      ['Thigh', 'thigh'],
      ['Shin', 'knee'],
      ['Foot', 'ankle'],
    ])
      out[name + s] = { up: 'Root', at: m(man[joint], side) };
  return out;
}
const offLine = (p, a, b) => {
  const d = b.clone().sub(a);
  const u = min(1, max(0, p.clone().sub(a).dot(d) / d.lengthSq()));
  return p.distanceTo(d.multiplyScalar(u).add(a));
};
const jointsOf = (man) => ['shoulder', 'elbow', 'wrist', 'thigh', 'knee', 'ankle'].map((k) => v3(man[k]));
/** The share of a sleeve, or nothing where the coat begins. */
function sleeveShares(man, p, s) {
  const [shoulder, elbow, wrist] = jointsOf(man);
  const [up, mid, low] = man.edge;
  const edge = p.y > 0.16 ? up + (mid - up) * smooth(0.24, 0.16, p.y) : mid + (low - mid) * smooth(0.16, 0.06, p.y);
  if (p.y > (man.id === 'R22' ? -0.05 : -0.1) && p.y < 0.36 && p.z > edge - 0.01 && p.x > -0.07) {
    const w = smooth(edge - 0.01, edge + 0.012, p.z);
    const fore = smooth(elbow.y + 0.02, elbow.y - 0.02, p.y);
    const hand = smooth(wrist.y + 0.012, wrist.y - 0.012, p.y);
    const cap = smooth(shoulder.y + 0.0, shoulder.y + 0.05, p.y) * 0.5;
    const arm = w * (1 - cap);
    return {
      Chest: 1 - arm,
      [`Upper${s}`]: arm * (1 - fore),
      [`Fore${s}`]: arm * fore * (1 - hand),
      [`Hand${s}`]: arm * hand,
    };
  }
  return undefined;
}
export function retinueShares(man, at) {
  const s = at.z >= 0 ? 'R' : 'L';
  const p = new Vector3(at.x, at.y, abs(at.z));
  const [, , , hip, knee, ankle] = jointsOf(man);
  const sleeve = sleeveShares(man, p, s);
  if (sleeve) return sleeve;
  if (p.y < -0.42) return { [`Foot${s}`]: 1 };
  const own = min(offLine(p, hip, knee), offLine(p, knee, ankle));
  const bare = man.id === 'R21' && p.y < -0.2 && p.x > -0.055;
  if (p.y < 0 && (bare || own < man.leg)) {
    const [k, f, h] = [
      smooth(knee.y + 0.03, knee.y - 0.03, p.y),
      smooth(ankle.y + 0.02, ankle.y - 0.01, p.y),
      smooth(-0.09, -0.02, p.y),
    ];
    return { Hips: h, [`Thigh${s}`]: (1 - h) * (1 - k), [`Shin${s}`]: (1 - h) * k * (1 - f), [`Foot${s}`]: k * f };
  }
  if (p.x < man.back(p.y) && p.y < man.tail[0] + 0.02) {
    const [a, b] = [
      smooth(man.tail[0] + 0.02, man.tail[0] - 0.05, p.y),
      smooth(man.tail[1] + 0.06, man.tail[1] - 0.06, p.y),
    ];
    return {
      Chest: man.tail[0] > 0.2 ? 1 - a : 0,
      Hips: man.tail[0] > 0.2 ? 0 : 1 - a,
      TailA: a * (1 - b),
      TailB: a * b,
    };
  }
  if (p.y < 0.03) {
    const w = smooth(0.03, -0.06, p.y);
    const side = smooth(0.03, -0.01, p.x);
    return { Hips: 1 - w, Lap: w * (1 - side), TailA: w * side };
  }
  const neck = smooth(man.head[1] - 0.012, man.head[1] + 0.02, p.y) * smooth(0.1, 0.075, p.z);
  const [c, w] = [smooth(0.12, 0.17, p.y), smooth(0.02, 0.07, p.y)];
  return { Head: neck, Chest: (1 - neck) * c, Waist: (1 - c) * w, Hips: (1 - c) * (1 - w) };
}
export class Retainer {
  constructor(man) {
    this.man = man;
    this.bones = retinueBones(man);
    this.rest = Object.fromEntries(Object.entries(this.bones).map(([n, b]) => [n, new Matrix4().setPosition(b.at)]));
  }
  pose(p, t) {
    const world = { Root: new Matrix4() };
    const [hips, waist, chest] = [TRUNK.hips, TRUNK.waist, TRUNK.chest].map(v3);
    const breath = 1.4 * sin(t * 1.6) * p.sway;
    const root = turned(new Matrix4().makeTranslation(p.x, 0, 0), hips, q(0, p.yaw, 0));
    const low = root.clone().multiply(new Matrix4().makeTranslation(0, p.y - 0.004 * p.sway * (1 + sin(t * 1.6)), 0));
    world.Hips = turned(low, hips, q(p.roll * 0.4, p.twist * 0.25, -p.lean));
    world.Waist = turned(world.Hips, waist, q(p.roll * 0.3, p.twist * 0.35, -p.bow * 0.45));
    world.Chest = turned(world.Waist, chest, q(p.roll * 0.3, p.twist * 0.4, -p.bow * 0.55 + breath));
    world.Head = turned(world.Chest, v3(this.man.head), q(-p.roll * 0.5, p.look - p.twist * 0.6, -p.nod - breath));
    this.cloth(p, t, world);
    this.legs(p, root, world);
    this.arms(p, root, world);
    return world;
  }
  /** It hangs from him, whichever way he leans. */
  cloth(p, t, world) {
    const { TailA, TailB, Lap } = this.bones;
    const hung = (up, at, deg) => {
      const to = at.clone().applyMatrix4(up);
      const rot = q(0, p.yaw, 0)
        .slerp(turnOf(up), 0.3)
        .multiply(q(0, 0, deg));
      return turned(new Matrix4().makeTranslation(to.sub(at)), at, rot);
    };
    const wave = (k) => 2.2 * sin(t * 1.6 - k) * p.sway;
    world.TailA = hung(this.man.tail[0] > 0.2 ? world.Chest : world.Hips, TailA.at, -p.tail * 0.6 + wave(0.6));
    world.TailB = turned(world.TailA, TailB.at, q(0, 0, -p.tail * 0.6 + wave(1.6)));
    world.Lap = hung(world.Hips, Lap.at, p.lap + wave(1) * 0.5);
  }
  legs(p, root, world) {
    for (const [k, s] of ['R', 'L'].entries()) {
      const m = k ? -1 : 1;
      const [hip, knee, ankle] = ['thigh', 'knee', 'ankle'].map(
        (j) => new Vector3(this.man[j][0], this.man[j][1], this.man[j][2] * m),
      );
      const [ahead, high, heel] = p.feet.slice(k * 3, k * 3 + 3);
      const top = hip.clone().applyMatrix4(world.Hips);
      const foot = ankle
        .clone()
        .add(new Vector3(ahead, high, 0))
        .applyMatrix4(root);
      const like = turnOf(root);
      const [a, b] = [hip.distanceTo(knee), knee.distanceTo(ankle)];
      const joint = bentAt(top, foot, a, b, new Vector3(1, 0.05, m * 0.12).applyQuaternion(like));
      world[`Thigh${s}`] = laid(hip, knee, top, joint, like);
      world[`Shin${s}`] = laid(knee, ankle, joint, foot, like);
      world[`Foot${s}`] = turned(
        new Matrix4().makeTranslation(foot.clone().sub(ankle)),
        ankle,
        like.multiply(q(0, 0, -heel)),
      );
    }
  }
  arms(p, root, world) {
    const grip = v3(this.man.grip);
    const at = v3(p.grip).applyMatrix4(root);
    const { along, edge, turn } = heldAt(p.az, p.el, p.cut);
    if (p.right) this.free(1, p.right, root, world);
    else this.reach(1, at, turnOf(root).multiply(this.hand(1, edge, along)), world);
    world.Held = turned(new Matrix4().makeTranslation(at.clone().sub(grip)), grip, turnOf(root).multiply(turn));
    this.free(-1, p, root, world);
  }
  free(m, { left, point, palm }, root, world) {
    const f = new Vector3(point[0], point[1], point[2] * m).normalize();
    const to = new Vector3(palm[0], palm[1], palm[2] * m);
    to.addScaledVector(f, -to.dot(f)).normalize();
    const rot = turnOf(root).multiply(this.hand(m, f, f.clone().cross(to).multiplyScalar(m)));
    this.reach(m, new Vector3(left[0], left[1], left[2] * m).applyMatrix4(root), rot, world);
  }
  hand(m, f, ahead) {
    const own = v3(this.man.grip).sub(v3(this.man.wrist)).setZ(0).normalize();
    return palmed(own, f, m > 0 ? ahead : ahead);
  }
  reach(m, hold, rot, world) {
    const s = m > 0 ? 'R' : 'L';
    const [shoulder, elbow, wrist, grip] = ['shoulder', 'elbow', 'wrist', 'grip'].map(
      (j) => new Vector3(this.man[j][0], this.man[j][1], this.man[j][2] * m),
    );
    const hand = wrist.clone().sub(grip).applyQuaternion(rot).add(hold);
    const like = turnOf(world.Chest);
    const top = shoulder.clone().applyMatrix4(world.Chest);
    const pole = new Vector3(-0.6, -0.6, m * 0.6).applyQuaternion(like);
    const joint = bentAt(top, hand, shoulder.distanceTo(elbow), elbow.distanceTo(wrist), pole);
    world[`Upper${s}`] = laid(shoulder, elbow, top, joint, like);
    world[`Fore${s}`] = laid(elbow, wrist, joint, hand, like);
    world[`Hand${s}`] = turned(new Matrix4().makeTranslation(hand.clone().sub(wrist)), wrist, rot);
  }
}
