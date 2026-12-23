// The matriarch's body: turns a handful of intentions (spine, neck, jaws, claws, tail) into the turns of her 53 bones.
// Lengths are thousandths of the art's unit, +x ahead, +y up; angles are degrees, a positive pitch lifts the front.
import { Euler, MathUtils, Quaternion, Vector3 } from 'three';

const { sin, cos, max, min, abs, PI } = Math;
const D = PI / 180;
/** Where the art's mouth looks: 42 degrees off to her left and 21 up. */
const LOOK = new Vector3(0.6891, 0.3595, -0.6292);
export const STEP = 80;
/** Share of a step a claw is in the air. */
export const AIR = 0.42;
const SPINE = 12;
const q = (x = 0, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x * D, y * D, z * D, 'YXZ'));
const hump = (x, wide) => max(0, 1 - (x / wide) ** 2) ** 2;

const REST = {
  jaw: 0.5, // 0 shut, 1 the art's open mouth, 1.2 wider
  aim: 0.8, // 1: the mouth looks straight ahead
  rear: 0, // pitch of the chest; the front claws leave the ground with it
  neck: 0, // pitch of the neck, spread over three joints
  nod: 0, // pitch of the head alone
  yaw: 0, // of neck and head
  roll: 0,
  surge: 0, // of the chest, ahead
  heave: 0, // of the chest, up
  claw: 0, // the great claws reach ahead
  dig: 0, // and rake in turn
  lash: 0, // the tail to her left (+) or right
  curl: 0, // the tail up
  sway: 1, // of the resting tail
  throat: 0, // swells
  gulp: -9, // which joint a swallowed lump is at: -3 head, 0 chest, 11 tail
  shake: 0,
  gait: -1, // 0..1 through a step
  limp: 0, // 1: every leg gives way
};

/** A line the whole body runs along like a train: pitch at every length `s` from the resting chest. */
export class Track {
  constructor(pitch, from, to) {
    this.from = from;
    this.pitch = pitch;
    this.at = [[0, 0]];
    for (let s = from; s < to; s++) {
      const [x, y] = this.at.at(-1);
      this.at.push([x + cos(pitch(s) * D), y + sin(pitch(s) * D)]);
    }
  }
  point(s) {
    const i = min(this.at.length - 2, max(0, Math.floor(s - this.from)));
    const u = s - this.from - i;
    const [a, b] = [this.at[i], this.at[i + 1]];
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  }
}

export class Matriarch {
  /** `heads`: bone name -> its resting joint in thousandths. */
  constructor(heads) {
    this.heads = heads;
    this.jaws = [0, 1, 2, 3, 4].map((k) => {
      const a = (21 + 72 * k) * D;
      const right = new Vector3(LOOK.z, 0, -LOOK.x).normalize();
      const up = right.clone().cross(LOOK);
      const dir = up.multiplyScalar(cos(a)).addScaledVector(right, sin(a));
      return { dir, axis: dir.clone().cross(LOOK).normalize() };
    });
  }
  /** Bone name -> { t, q, s } to add to its rest. `ride`: { track, s, zero } when the body runs along a track. */
  pose(given, time, ride) {
    const p = { ...REST, ...given };
    const out = {};
    const world = this.spine(p, time, out, ride);
    this.neck(p, time, out);
    this.mouth(p, time, out);
    this.legs(p, out, world, ride);
    return out;
  }
  /** Pitch of each spine joint in the world. */
  slopes(p, ride) {
    const all = Array.from({ length: SPINE }, (_, k) => k);
    if (ride) return all.map((k) => ride.track.pitch(ride.s - (k ? 35 + 65 * k : 0)));
    // the chest rears, and two joints behind it bring the back down again
    return all.map((k) => p.rear * ([1, 0.55, 0.2][k] ?? 0) - (k > 3 ? p.curl * (k - 3) * 1.6 : 0));
  }
  /** Where a joint of the spine hangs on the one before it. */
  hang(name, from, local) {
    const own = this.heads[name];
    const at = own.clone().sub(from.rest).applyQuaternion(from.q).add(from.at);
    return { q: from.q.clone().multiply(local), at, rest: own };
  }
  spine(p, time, out, ride) {
    const pitch = this.slopes(p, ride);
    const chest = this.heads.Thorax;
    const shift = new Vector3(p.surge, p.heave, 0);
    if (ride) {
      const [x, y] = ride.track.point(ride.s);
      shift.set(x + ride.x, y + ride.y, 0);
    }
    const joints = [];
    const wave = p.gait >= 0 ? p.gait * 2 * PI : time * 1.3;
    for (let k = 0; k < SPINE; k++) {
      const name = k ? `Abdomen_${k}` : 'Thorax';
      const local = this.bend(p, k, pitch[k] - (pitch[k - 1] ?? 0), wave, time);
      const fat = 1 + 0.3 * hump(p.gulp - k, 1.7) + 0.012 * sin(time * 1.3 - k * 0.5);
      out[name] = { q: local, s: [1, fat, fat], t: k ? [0, 0, 0] : shift.toArray() };
      joints.push(
        k ? this.hang(name, joints[k - 1], local) : { q: local.clone(), at: chest.clone().add(shift), rest: chest },
      );
    }
    // a swollen joint must not swell the ones after it
    for (let k = SPINE - 1; k > 0; k--) {
      const mine = out[`Abdomen_${k}`].s;
      const before = out[k > 1 ? `Abdomen_${k - 1}` : 'Thorax'].s;
      out[`Abdomen_${k}`].s = mine.map((v, i) => v / before[i]);
    }
    return joints;
  }
  /** The turn of spine joint `k` against the one before: its slope, the wave of the gait, the lash of the tail. */
  bend(p, k, slope, wave, time) {
    const back = min(1, max(0, (k - 2) / 6));
    const sway = p.sway * (0.3 + 0.14 * k) * sin(wave - k * 0.68) * (p.gait >= 0 ? 1.7 : 1);
    const yaw = k ? sway + p.lash * (k < 4 ? 0.02 : 0.125) : 0;
    const shiver = p.shake * 0.7 * sin(time * 71 + k * 2.1);
    return q(shiver * 0.6, yaw, slope + back * 0.8 * p.sway * cos(wave - k * 0.6) + shiver);
  }
  neck(p, time, out) {
    const shiver = p.shake * sin(time * 63);
    const breath = sin(time * 1.3);
    const yaw = (share, own) => -42 * p.aim * share + p.yaw * own;
    const chest = out.Thorax.s;
    const swell = (at) => 1 + 0.22 * hump(p.gulp + at, 1.5) + 0.07 * p.throat;
    const base = swell(2.2);
    const upper = swell(3.2);
    out.NeckBase = {
      q: q(p.roll * 0.3, yaw(0.26, 0.3), p.neck * 0.4 + 0.8 * breath - (p.rear > 0 ? p.rear * 0.35 : 0)),
      t: [0, 0, 0],
      s: [1, base / chest[1], base / chest[2]],
    };
    out.NeckUpper = {
      q: q(p.roll * 0.35 + shiver, yaw(0.34, 0.34), p.neck * 0.34 - 1.1 * breath + 0.7 * shiver),
      t: [0, 0, 0],
      s: [upper / base, 1, upper / base],
    };
    out.Cranium = {
      q: q(p.roll * 0.35 - shiver, yaw(0.4, 0.36), p.neck * 0.26 + p.nod - 12 * p.aim + 1.2 * breath - shiver),
      t: [0, 0, 0],
      s: [1 / upper, 1, 1 / upper],
    };
  }
  mouth(p, time, out) {
    const { jaw } = p;
    out.Pharynx = {
      q: q(),
      t: LOOK.clone()
        .multiplyScalar(-14 * p.throat - 4 * (1 - min(1, jaw)) - 2.5 * sin(time * 2.6))
        .toArray(),
      s: Array(3).fill(1 - 0.14 * p.throat - 0.11 * (1 - min(1, jaw))),
    };
    this.jaws.forEach(({ axis, dir }, k) => {
      const own =
        1 - jaw + 0.025 * sin(time * 1.9 + 2 * k) * min(1, jaw * 4) + p.shake * 0.05 * sin(time * 57 + 1.9 * k);
      const shut = max(0, own);
      out[`Jaw_${k}`] = { q: new Quaternion().setFromAxisAngle(axis, own * 92.4 * D), t: [0, 0, 0], s: [1, 1, 1] };
      for (const side of [-1, 1])
        out[`JawEdge_${k}${side > 0 ? 'A' : 'B'}`] = {
          q: q(),
          t: axis
            .clone()
            .multiplyScalar(-side * 60.9 * min(1, shut) ** 1.65)
            .toArray(),
          s: [1, 1, 1],
        };
      out[`Fang_${k}`] = {
        q: new Quaternion().setFromAxisAngle(axis, -0.14 * (1 - min(1, jaw)) - 0.16 * p.throat),
        t: dir
          .clone()
          .multiplyScalar(-4.8 * (1 - min(1, jaw)))
          .addScaledVector(LOOK, 6 * p.throat)
          .toArray(),
        s: [1, 1, 1],
      };
    });
  }
  /** Planted claws stay where they are; with the chest up, or on a track, they hang from the spine. */
  legs(p, out, spine, ride) {
    for (const i of [0, 1])
      for (let k = 0; k < 4; k++) {
        const [hipName, clawName] = [`Leg_${i}_${k}`, `Claw_${i}_${k}`];
        const carrier = spine[k];
        const [hip, claw] = [this.heads[hipName], this.heads[clawName]];
        const carry = (v) => v.clone().sub(carrier.rest).applyQuaternion(carrier.q).add(carrier.at);
        const free = ride ? ride.free : k ? 0 : min(1, max(0, p.rear) / 9);
        const foot = claw
          .clone()
          .add(this.tread(p, i, k))
          .lerp(carry(claw).add(this.paw(p, i, k, free)), free);
        const top = carry(hip);
        top.y -= 26 * p.limp;
        const turn = new Quaternion().slerp(carrier.q, free);
        out[hipName] = { q: turn, t: top.clone().sub(hip).toArray(), s: [1, 1, 1] };
        const local = foot.sub(top).applyQuaternion(turn.clone().invert()).sub(claw.clone().sub(hip));
        const curl = k ? 0 : p.claw * 14 - 24 * p.dig * max(0, sin(p.beat + i * PI));
        out[clawName] = { q: q(0, 0, curl * free), t: local.toArray(), s: [1, 1, 1] };
      }
  }
  tread({ gait, claw, dig, beat = 0, limp }, i, k) {
    const side = i ? 1 : -1;
    const out = new Vector3(k ? 0 : claw * 34, 0, side * (limp * (22 + 9 * k)));
    if (gait >= 0) {
      const u = (gait + i * 0.5 + k * 0.23) % 1;
      const up = u < AIR ? sin((PI * u) / AIR) : 0;
      const along = u < AIR ? MathUtils.smoothstep(u, 0, AIR) : 1 - (u - AIR) / (1 - AIR);
      out.add(new Vector3((along - 0.5) * STEP, up * (k ? 20 : 34), side * up * 7));
    }
    if (dig && k === 0) out.add(new Vector3(-dig * 40 * sin(beat + i * PI), dig * 30 * max(0, cos(beat + i * PI)), 0));
    return out;
  }
  /** What a hanging claw does. */
  paw(p, i, k, free) {
    if (k) return new Vector3();
    const side = i ? 1 : -1;
    return new Vector3(26 * p.claw, 14 * abs(p.claw), side * 16 * free);
  }
}
