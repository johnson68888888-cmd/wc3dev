// Bakes the horde's duty actors: skin repair, clips, trailing cloth and equipment, as portable glTF.
// Usage (GLTF_TOOLS set, see ../characters/README.md): node tools/duty/bake.mjs <delivery folder> <output folder>
// [id...]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { drape } from './cloth.mjs';
import { flagBones, readFlag, readHaft, readPack } from './gear.mjs';
import { hauler } from './hauler.mjs';
import { writeActor } from './out.mjs';
import { Pose, vec } from './pose.mjs';
import { readBody, rebone, settle } from './rig.mjs';
import { scout } from './scout.mjs';
import { smith } from './smith.mjs';
import { warden } from './warden.mjs';

const [from, to, ...only] = process.argv.slice(2);
const ACTORS = [smith, hauler, scout, warden];
const FPS = 60;
const TOUCH = 0.004;
mkdirSync(to, { recursive: true });
const source = (id, name) => path.join(from, 'models', id, `${name}.glb`);
const save = (id, body, clips, extras) => writeActor(path.join(to, `${id}.glb`), body, clips, extras);
const round = (x, n = 3) => +x.toFixed(n);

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
class Tracks {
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

/** Puts the actor into its clip at `t`; a falling body never sinks into the ground. */
function player(actor, body, pose, clip, grip, loose, worst) {
  const lifts = new Map();
  return (t) => {
    pose.wrung = 0;
    worst.miss = Math.max(worst.miss, actor.act(pose, clip.key(t), grip));
    worst.wrung = Math.max(worst.wrung, pose.wrung);
    if (!clip.floor) return;
    const k = Math.round(t * FPS);
    if (!lifts.has(k)) lifts.set(k, Math.max(0, TOUCH - lowest(body, pose, loose)));
    pose.shift[0].y += lifts.get(k);
    pose.solve();
  };
}

function bakeClip(actor, body, pose, clip, grip, flag) {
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
  return { report, body: tracks.asClip(true), flag: flag && bakeFlag(flag, actor, pose, clip, poseAt, how) };
}

/** The banner's cloth, dragged along by the back that carries it. */
function bakeFlag(flag, actor, pose, clip, poseAt, how) {
  const seat = vec(actor.flag.seat);
  const tracks = new Tracks(clip, flag.pose);
  const ride = (t) => {
    poseAt(t);
    flag.pose.reset();
    flag.pose.q[0].copy(pose.facing(actor.flag.bone));
    flag.pose.shift[0].copy(pose.carry(actor.flag.bone, seat));
    flag.pose.solve();
  };
  const write = (f) => {
    // the runtime hangs the pole on the bone; only the cloth has a life of its own
    flag.pose.q[0].identity();
    tracks.write(f);
  };
  drape(flag.pose, flag.chains, { ...how, gust: 1.1, poseAt: ride, write });
  tracks.finish();
  return tracks.asClip(false);
}

async function equip(actor, pose, report) {
  const gear = {};
  if (actor.tool) {
    const { id, length, grip } = actor.tool;
    const tool = await readHaft(source(id, 'source'), length, grip);
    await save(id, tool, []);
    gear.grip = actor.grip(pose, tool);
    const { seat, along, strike } = gear.grip;
    report.props.push({ id, bone: 'HandR', at: seat.toArray(), along: along.toArray(), strike: strike.toArray() });
  }
  if (actor.pack) {
    const { id, height } = actor.pack;
    await save(id, await readPack(source(id, 'source'), height), []);
    report.props.push({ id, bone: 'Load', at: [0, 0, 0] });
  }
  if (actor.flag) {
    const { id, length, bone, seat } = actor.flag;
    const body = rebone(await readFlag(source(id, 'source'), length), flagBones(length));
    gear.flag = { body, pose: new Pose(body), chains: body.chains };
    report.props.push({ id, bone, at: vec(seat).sub(pose.rest(bone)).toArray() });
  }
  return gear;
}

for (const actor of ACTORS) {
  if (only.length && !only.includes(actor.id)) continue;
  const body = settle(await readBody(source(actor.id, 'walk')), actor.height, actor.ahead);
  // the static delivery has the same mesh and the full 2K maps
  body.maps = (await readBody(source(actor.id, 'source'))).maps;
  rebone(body, actor.bones(body.heads));
  actor.skin(body);
  const pose = new Pose(body);
  const report = { bones: body.bones.length, props: [], clips: {} };
  const { grip, flag } = await equip(actor, pose, report);
  const clips = actor.clips.map((c) => ({ name: c.name, ...bakeClip(actor, body, pose, c, grip, flag) }));
  for (const c of clips) report.clips[c.name] = c.report;
  await save(
    actor.id,
    body,
    clips.map((c) => c.body),
    { props: report.props },
  );
  if (flag)
    await save(
      actor.flag.id,
      flag.body,
      clips.map((c) => c.flag),
    );
  writeFileSync(path.join(to, `${actor.id}.json`), `${JSON.stringify(report, null, 1)}\n`);
  console.log(actor.id, report.bones, 'bones');
  for (const [name, r] of Object.entries(report.clips)) console.log(' ', name, JSON.stringify(r));
}
