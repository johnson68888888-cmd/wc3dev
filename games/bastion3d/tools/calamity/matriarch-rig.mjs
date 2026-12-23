// The matriarch's body: from how far she leans, where her tail lies and what each scythe reaches for to the place of
// every bone. Lengths are the art's unit, angles degrees; a positive lean, bow, neck or nod bends her forward.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { ARMS, EDGE, MID, mirror, PETALS, restOf, SIDES, skeleton, TAIL, TAILS, TRUNK } from './matriarch-bones.mjs';

const { sin, cos, min, max, PI, asin, atan2 } = Math;
const D = PI / 180;
/** The ground under her as the art stands. */
export const FLOOR = -0.4905;
const q = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * D, y * D, z * D, 'YXZ'));
const vec = (p) => new Vector3(p[0], p[1], p[2]);
const UP = new Vector3(0, 1, 0);
/** Trunk joints from the ground up: each one's share of lean, bow, neck and nod, and of twist, roll and look. */
const SHARES = {
  Belly: [0.12, 0, 0, 0, 0.1, 0.05, 0],
  Rise1: [0.44, 0.04, 0, 0, 0.2, 0.15, 0],
  Rise2: [0.44, 0.26, 0, 0, 0.25, 0.25, 0],
  Waist: [0, 0.4, 0, 0, 0.25, 0.3, 0],
  Chest: [0, 0.3, 0.1, 0, 0.2, 0.25, 0.1],
  Neck: [0, 0, 0.55, 0.15, 0, 0, 0.35],
  Head: [0, 0, 0.35, 0.85, 0, 0, 0.55],
};
const NAMES = Object.keys(TRUNK);

export const REST = {
  /** Ahead, and the whole of her up. */
  surge: 0,
  heave: 0,
  yaw: 0,
  lean: 0,
  bow: 0,
  neck: 0,
  nod: 0,
  twist: 0,
  roll: 0,
  look: 0,
  tilt: 0,
  /** 0 the bud is shut, 1 the art's open crown, 1.3 flung wide. */
  jaw: 0.92,
  /**
   * The tail: 0 to her left as in the art, 1 straight behind; 1 its end stands up, 0 all of it lies; to her left (+).
   */
  trail: 0.35,
  curl: 1,
  lash: 0,
  sway: 1,
  shake: 0,
  throat: 0,
  /** Where a swallowed lump is, in joints from the skull (0) down the trunk (6) and the tail (15). */
  gulp: -9,
  /** 0..1 through a wave of the crawl. */
  gait: -1,
};

/** A line her whole length runs along like a train: pitch in degrees at every length from `from`, in thousandths. */
export class Track {
  constructor(pitch, from, to) {
    this.from = from;
    this.pitch = pitch;
    this.at = [[0, 0]];
    for (let s = from; s < to; s++) {
      const [x, y] = this.at.at(-1);
      this.at.push([x + 0.001 * cos(pitch(s) * D), y + 0.001 * sin(pitch(s) * D)]);
    }
  }
  point(s) {
    const i = min(this.at.length - 2, max(0, Math.floor(s - this.from)));
    const u = s - this.from - i;
    const [a, b] = [this.at[i], this.at[i + 1]];
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  }
}
/** The turn that carries axis `a` with its side `as` onto `b` with side `bs`. */
function carry(a, as, b, bs) {
  const basis = (y0, x0) => {
    const y = y0.clone().normalize();
    const x = x0.clone().addScaledVector(y, -x0.dot(y)).normalize();
    return new Matrix4().makeBasis(x, y, x.clone().cross(y));
  };
  return new Quaternion().setFromRotationMatrix(basis(b, bs).multiply(basis(a, as).invert()));
}

/**
 * Of each piece of the tail as the art has it: length, heading, climb, the climb that keeps it on the ground, belly.
 */
const PIECES = Array.from({ length: TAILS }, (_, k) => {
  const d = vec(TAIL[k + 1]).sub(vec(TAIL[k]));
  const long = d.length();
  d.normalize();
  const belly = new Vector3(1 - min(1, k / 3), -1, 0);
  return {
    long,
    d,
    head: atan2(d.x, d.z) / D,
    climb: asin(d.y) / D,
    flat: asin((TAIL[k + 1][3] - TAIL[k][3]) / long) / D,
    belly,
  };
});
for (let k = 5; k < TAILS; k++) {
  const turned = new Quaternion().setFromUnitVectors(PIECES[k - 1].d, PIECES[k].d);
  PIECES[k].belly = PIECES[k - 1].belly.clone().applyQuaternion(turned);
}
/** Length from the belly along her to each bone: up the trunk (+), down the tail (-). */
const LONG = {};
for (const [k, n] of NAMES.entries())
  LONG[n] = k ? LONG[NAMES[k - 1]] + vec(TRUNK[n]).distanceTo(vec(TRUNK[NAMES[k - 1]])) : 0;
for (let k = 0, s = 0; k < TAILS; k++) {
  LONG[`Tail${k}`] = s;
  s -= PIECES[k].long;
}

export class Matriarch {
  constructor() {
    this.bones = skeleton();
    this.rest = Object.fromEntries(Object.entries(this.bones).map(([n, b]) => [n, restOf(b)]));
  }
  /** Bone name -> matrix that moves the art's vertices. `p.heavy` and `p.rear`: what each side's scythe does. */
  pose(p, t, ride) {
    const world = { Root: new Matrix4() };
    const turns = this.turns(p, t);
    const base = vec(TRUNK.Belly).add(new Vector3(p.surge, p.heave, 0));
    if (ride) this.board(turns, base, ride, p);
    const set = (name, at, turn, s = 1) => {
      world[name] = new Matrix4()
        .compose(at, turn, new Vector3(s, 1, s))
        .multiply(new Matrix4().makeTranslation(this.bones[name].at.clone().negate()));
      return world[name];
    };
    let at = base.clone();
    for (const [k, name] of NAMES.entries()) {
      set(name, at, turns[name], this.fat(p, t, 6 - k));
      const next = NAMES[k + 1];
      if (next) at = at.clone().add(vec(TRUNK[next]).sub(vec(TRUNK[name])).applyQuaternion(turns[name]));
    }
    at = base.clone();
    for (let k = 0; k < TAILS; k++) {
      const name = `Tail${k}`;
      set(name, at, turns[name], this.fat(p, t, 7 + k));
      at = at.clone().add(PIECES[k].d.clone().multiplyScalar(PIECES[k].long).applyQuaternion(turns[name]));
    }
    this.crown(p, t, world);
    const chest = world.Chest;
    for (const s of SIDES)
      for (const arm of Object.keys(ARMS)) this.arm(arm, s, p[arm + s], chest, world, p.shake * sin(t * 59 + s.length));
    return world;
  }
  /** How swollen joint `k` is: her breath, and a lump on its way down. */
  fat(p, t, k) {
    const lump = max(0, 1 - ((p.gulp - k) / 1.8) ** 2) ** 2;
    return 1 + (k > 1 ? 0.24 * lump + 0.01 * sin(t * 1.3 - k * 0.5) : 0.08 * lump);
  }
  /** The turn of every joint of trunk and tail in the world. */
  turns(p, t) {
    const out = {};
    const shiver = p.shake * sin(t * 63);
    const breath = sin(t * 1.3) * p.sway;
    const wave = p.gait >= 0 ? p.gait * 2 * PI : t * 1.3;
    const at = q(0, p.yaw, 0);
    for (const [k, name] of NAMES.entries()) {
      const [lean, bow, neck, nod, twist, roll, look] = SHARES[name];
      const bend = lean * p.lean + bow * p.bow + neck * p.neck + nod * p.nod;
      const glide = p.gait >= 0 ? 1.5 * sin(wave + 1.2 - k * 0.55) : 0.5 * sin(wave - k * 0.5) * p.sway;
      const local = q(
        roll * p.roll + (k > 4 ? p.tilt * 0.5 : 0) + glide + shiver * (k > 3 ? 1.2 : 0.3),
        twist * p.twist + look * p.look,
        -bend + 0.55 * breath * (k > 2 ? 1 : 0.2) * (k > 4 ? -1 : 1) + shiver * 0.8 * (k > 3 ? 1 : 0),
      );
      at.multiply(local);
      out[name] = at.clone();
    }
    for (let k = 0; k < TAILS; k++) out[`Tail${k}`] = this.lay(p, k, wave, shiver);
    return out;
  }
  /** One piece of the tail, set by where it heads and how it climbs, so that it stays on the ground. */
  lay(p, k, wave, shiver) {
    const { d, head, climb, flat, belly } = PIECES[k];
    const back = -90 - head;
    // the art's heading is about -157 (to her left and back); behind her is -90
    const straight = min(1, (k + 1) / 3) * p.trail;
    const moving = p.gait >= 0;
    const swing = (moving ? 15 : 3.2 * p.sway) * min(1, (k + 0.4) / 2.5) * sin(wave - k * (moving ? 0.78 : 0.62));
    const heading = head + back * straight - p.lash * min(1, 0.25 + k * 0.17) + swing + shiver * 0.8 + p.yaw;
    const up = flat + (climb - flat) * p.curl + (k > 4 ? 2.5 * p.sway * p.curl * sin(wave - k * 0.5) : 0);
    const to = new Vector3(sin(heading * D) * cos(up * D), sin(up * D), cos(heading * D) * cos(up * D));
    const down = belly.clone().applyQuaternion(new Quaternion().setFromAxisAngle(UP, (heading - head) * D));
    const under = new Vector3(0, -1, 0);
    // a tail that is laid down lies on its belly
    down.lerp(under, k > 4 ? 1 - min(1, p.curl) : 0);
    return carry(d, belly, to, down);
  }
  /** Part of her, or all, runs along a track instead; with `stand` 1 the trunk does not, only belly and tail; `tail` 0
   * leaves the tail
   *  where it lies. */
  board(turns, base, ride, p) {
    const { track, s, x, y, free, stand = 0, tail: held = 1 } = ride;
    if (free <= 0) return;
    const [bx, by] = track.point(s);
    base.lerp(new Vector3(bx + x, by + y, base.z), free);
    let bent = 0;
    for (const [name, long] of Object.entries(LONG)) {
      const tail = name.startsWith('Tail') ? PIECES[Number(name.slice(4))] : null;
      const next = tail ? -tail.long : (LONG[NAMES[NAMES.indexOf(name) + 1]] ?? long + 0.1) - long;
      const a = track.pitch(s + (long + next / 2) * 1000) * D;
      const ahead = new Vector3(cos(a), sin(a), 0);
      const front = new Vector3(sin(a), -cos(a), 0);
      const own = tail ? tail.d.clone().negate() : UP;
      const on = carry(own, tail ? tail.belly : new Vector3(1, 0, 0), ahead, front);
      if (!tail) {
        // whatever carries her, neck and head still look where they like
        const [, , neck, nod, , , look] = SHARES[name];
        bent += neck * p.neck + nod * p.nod;
        on.multiply(q(0, look * p.look, -bent));
      }
      turns[name].slerp(on, free * (tail ? held : 1 - stand));
    }
  }
  crown(p, t, world) {
    const head = world.Head;
    const throat = new Vector3(1, 0, 0);
    for (const [k, { root, out }] of PETALS.entries()) {
      const live = 0.022 * sin(t * 2.6 + 2.1 * k) * min(1, p.jaw * 3) + p.shake * 0.05 * sin(t * 57 + 1.9 * k);
      const shut = 1 - p.jaw + live;
      // the top petal is the longest and closes last, over the others
      const far = [70, 62, 66, 66, 62][k];
      const axis = out.clone().cross(throat).normalize();
      const turn = new Quaternion().setFromAxisAngle(axis, shut * far * D);
      const drop = 1 - 0.1 * p.throat;
      world[`Petal${k}`] = head
        .clone()
        .multiply(new Matrix4().compose(root, turn, new Vector3(1, drop, drop)))
        .multiply(new Matrix4().makeTranslation(root.clone().negate()));
    }
    world.Mouth = head.clone();
  }
  /**
   * One scythe. `h`: [wrist (ahead, up, out from her middle), blade, edge, planted, point on the ground (ahead, out)].
   */
  arm(arm, s, h, chest, world, shiver) {
    const m = s === 'R' ? 1 : -1;
    const [shoulder, elbow, wrist, point] = ARMS[arm].map((j) => mirror(vec(j), s));
    const side = (v) => new Vector3(v[0], v[1], v[2] * m);
    const turn = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(chest));
    const from = shoulder.clone().applyMatrix4(chest);
    const to = new Vector3(h[0], h[1], MID + h[2] * m).applyMatrix4(chest);
    const blade = side([h[3], h[4], h[5]]).normalize().applyQuaternion(turn);
    const edge = side([h[6], h[7], h[8]]).applyQuaternion(turn);
    const long = wrist.distanceTo(point);
    const ground = new Vector3(h[10], FLOOR - 0.02, MID + h[11] * m);
    if (h[9] > 0) {
      blade.lerp(ground.clone().sub(to).normalize(), h[9]).normalize();
      to.lerp(ground.clone().addScaledVector(blade, -long), h[9]);
    }
    const [a, b] = [shoulder.distanceTo(elbow), elbow.distanceTo(wrist)];
    const reach = to.clone().sub(from);
    const far = min((a + b) * 0.995, max(Math.abs(a - b) * 1.05, reach.length()));
    const line = reach.normalize();
    // the elbow stays on the side it has in the art
    const rest = elbow.clone().sub(shoulder).applyQuaternion(turn);
    if (arm === 'Heavy') rest.add(new Vector3(-0.05, -0.03, 0.05 * m).applyQuaternion(turn));
    const pole = rest.addScaledVector(line, -rest.dot(line)).normalize();
    const cosine = (a * a + far * far - b * b) / (2 * a * far);
    const bent = from
      .clone()
      .addScaledVector(line, a * cosine)
      .addScaledVector(pole, a * Math.sqrt(max(0, 1 - cosine * cosine)));
    const end = from.clone().addScaledVector(line, far);
    if (h[9] > 0) blade.lerp(ground.clone().sub(end).normalize(), h[9]).normalize();
    const lay = (name, at, turned) => {
      world[name + s] = new Matrix4()
        .compose(at, turned, new Vector3(1, 1, 1))
        .multiply(new Matrix4().makeTranslation(this.bones[name + s].at.clone().negate()));
    };
    const swing = (p0, p1, q0, q1) =>
      new Quaternion()
        .setFromUnitVectors(p1.clone().sub(p0).normalize().applyQuaternion(turn), q1.clone().sub(q0).normalize())
        .multiply(turn);
    lay(`${arm}Upper`, from, swing(shoulder, elbow, from, bent));
    lay(`${arm}Fore`, bent, swing(elbow, wrist, bent, end));
    const own = side(EDGE[arm]);
    lay(`${arm}Blade`, end, q(shiver * 2, 0, shiver * 2).multiply(carry(point.clone().sub(wrist), own, blade, edge)));
  }
}
