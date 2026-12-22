// Runs an actor through a clip frame by frame and collects the turns of its bones, with a report of what looks wrong.
import { MathUtils, Quaternion, Vector3 } from 'three';
import { drape } from './cloth.mjs';
import { limp } from './limp.mjs';
import { ease, vec } from './pose.mjs';

const FPS = 60;
const TOUCH = 0.004;
export const round = (x, n = 3) => +x.toFixed(n);

/** Lowest point of the skinned body, cloth aside. */
function lowest({ position, joints, weights, bones }, pose, loose) {
  let low = Number.POSITIVE_INFINITY;
  const p = new Vector3();
  const q = new Vector3();
  for (let v = 0; v < position.length / 3; v += 3) {
    if (loose.has(joints[v * 4])) continue;
    let y = 0;
    p.fromArray(position, v * 3);
    for (let k = v * 4; k < v * 4 + 4; k++) {
      if (!weights[k]) continue;
      const j = joints[k];
      y += weights[k] * q.copy(p).sub(bones[j].head).applyQuaternion(pose.Q[j]).add(pose.P[j]).y;
    }
    low = Math.min(low, y);
  }
  return low;
}

/** Collects the turns of a pose frame by frame. */
export class Tracks {
  constructor(clip, pose) {
    this.clip = clip;
    this.pose = pose;
    this.frames = Math.round(clip.seconds * FPS);
    this.turns = pose.q.map(() => new Float32Array((this.frames + 1) * 4));
    this.root = new Float32Array((this.frames + 1) * 3);
  }
  write(f) {
    const { pose, turns } = this;
    pose.q.forEach((q, i) => {
      const was = f ? new Quaternion().fromArray(turns[i], f * 4 - 4) : q;
      const s = was.dot(q) < 0 ? -1 : 1;
      turns[i].set([q.x * s, q.y * s, q.z * s, q.w * s], f * 4);
    });
    pose.bones[0].head
      .clone()
      .add(pose.shift[0])
      .toArray(this.root, f * 3);
  }
  /** Loops end on their first frame; a tumbling body's limbs never jump. */
  finish() {
    if (this.clip.floor) for (const a of this.turns) soften(a, this.frames);
    if (!this.clip.loop) return;
    for (const a of this.turns) a.set(a.slice(0, 4), this.frames * 4);
    this.root.set(this.root.slice(0, 3), this.frames * 3);
  }
  /** Fastest turn between two frames: degrees, when, which bone. */
  snap() {
    let worst = [0, 0, ''];
    const [a, b] = [new Quaternion(), new Quaternion()];
    this.turns.forEach((t, i) => {
      for (let f = 1; f <= this.frames; f++) {
        const deg = MathUtils.radToDeg(a.fromArray(t, f * 4 - 4).angleTo(b.fromArray(t, f * 4)));
        if (deg > worst[0]) worst = [round(deg, 1), round(f / FPS, 2), this.pose.bones[i].name];
      }
    });
    return worst;
  }
  asClip(moves) {
    const { clip, frames, turns, root } = this;
    const times = Float32Array.from({ length: frames + 1 }, (_, f) => (clip.seconds * f) / frames);
    return { name: clip.name, times, turns, shifts: new Map(moves ? [[0, root]] : []) };
  }
}
function soften(a, frames) {
  const was = a.slice();
  const q = new Quaternion();
  for (let f = 1; f < frames; f++) {
    const sum = [0, 0, 0, 0];
    for (let d = -2; d <= 2; d++) {
      const at = Math.min(frames, Math.max(0, f + d)) * 4;
      for (let k = 0; k < 4; k++) sum[k] += was[at + k] * (3 - Math.abs(d));
    }
    q.fromArray(sum)
      .normalize()
      .toArray(a, f * 4);
  }
}

/** Puts the actor into its clip at `t`; a falling body never sinks into the ground. With `clip.limp` ({ down, limbs })
 * it
 *  lies on its trunk from the moment `down`. */
function player(actor, body, pose, clip, grip, loose, worst) {
  const lifts = new Map();
  const slack = clip.limp && limp(body, clip.limp.limbs, loose, TOUCH);
  const held = slack ? new Set([...loose, ...slack.own]) : loose;
  const lift = (t) => {
    const gap = TOUCH - lowest(body, pose, held);
    return gap > 0 || !slack ? Math.max(0, gap) : gap * ease(clip.limp.down - 0.25, clip.limp.down, t);
  };
  return (t) => {
    pose.wrung = 0;
    worst.miss = Math.max(worst.miss, actor.act(pose, clip.key(t), grip));
    worst.wrung = Math.max(worst.wrung, pose.wrung);
    if (!clip.floor) return;
    const k = Math.round(t * FPS);
    if (!lifts.has(k)) lifts.set(k, lift(t));
    pose.shift[0].y += lifts.get(k);
    pose.solve();
    slack?.clear(pose);
  };
}

export function bakeClip(actor, body, pose, clip, grip, rider) {
  const worst = { miss: 0, wrung: 0 };
  const loose = new Set(actor.chains.flatMap((c) => c.bones.map((b) => pose.id(b))));
  const poseAt = player(actor, body, pose, clip, grip, loose, worst);
  const wind = clip.stride ? clip.stride / clip.seconds : 0;
  const tracks = new Tracks(clip, pose);
  const how = { seconds: clip.seconds, loop: clip.loop, frames: tracks.frames, wind, gust: 0.25 };
  const chains = actor.chains.map((c) => ({ ...c, tip: vec(c.tip) }));
  const low = [];
  const write = (f) => {
    tracks.write(f);
    low.push(lowest(body, pose, loose));
  };
  drape(pose, chains, { ...how, poseAt, write });
  tracks.finish();
  const report = {
    seconds: clip.seconds,
    ...(clip.stride && { stride: clip.stride }),
    ...(clip.hits && { hits: clip.hits }),
    unreached: round(worst.miss),
    snap: tracks.snap(),
    wrung: Math.round(worst.wrung),
    ground: [round(Math.min(...low)), round(Math.max(...low))],
  };
  return { report, body: tracks.asClip(true), rider: rider?.(clip, poseAt, how) };
}
