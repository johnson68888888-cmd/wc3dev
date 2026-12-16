// Resample the two sword poses offline. Solve each arm from the shared hilt trajectory in metres.
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import { GLB_HEROES } from '../../src/data/hero-glb.ts';
import { brace } from './king-plant.mjs';
import { bend, world } from './mixamo-fit.mjs';
import { curl } from './mixamo-grip.mjs';
import { mq, pos, rot } from './mixamo-source.mjs';
import { withinReach } from './titan-motion.mjs';

function sample(c, t) {
  const s = c.getSampler();
  const times = s.getInput().getArray();
  const o = s.getOutput();
  let i = times.findIndex((x) => x >= t);
  if (i < 0) i = times.length - 1;
  const j = Math.max(0, i - 1);
  const u = i === j ? 0 : (t - times[j]) / (times[i] - times[j]);
  const a = o.getElement(j, []);
  const b = o.getElement(i, []);
  const node = c.getTargetNode();
  if (a.length === 4)
    node.setRotation(
      new Quaternion(...a)
        .normalize()
        .slerp(new Quaternion(...b).normalize(), u)
        .toArray(),
    );
  else if (c.getTargetPath() === 'translation')
    node.setTranslation(new Vector3(...a).lerp(new Vector3(...b), u).toArray());
}
function arm(rig, side, at, q) {
  const k = `hand_${side}`;
  const sign = side === 'r' ? -1 : 1;
  const offset = rig.knight ? new Vector3(0.006, -0.106, 0.013) : new Vector3(-sign * 0.032, -0.102, 0.016);
  const target = at.clone().sub(offset.applyQuaternion(q));
  const f = { pose: new Map() };
  bend(rig, f, [`upperarm_${side}`, `forearm_${side}`, k], target, new Vector3(sign * 0.65, -1, -0.36));
  world(rig, f, k, q.clone().multiply(rig.rest.get(k)));
}
function ease(x) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}
// The hips lead the hands. Preserve each planted ankle and the direction of its knee as the weight shifts.
function plant(rig, coil, drive) {
  const pelvis = rig.byName.get('pelvis');
  const feet = ['r', 'l'].map((side) => {
    const names = ['thigh_', 'shin_', 'foot_'].map((s) => s + side);
    const [hip, knee, ankle] = names.map((s) => pos(rig.byName.get(s)));
    const line = ankle.clone().sub(hip).normalize();
    const pole = knee.sub(hip);
    return { names, ankle, pole: pole.addScaledVector(line, -pole.dot(line)) };
  });
  const shift = new Vector3(-0.095 * coil + 0.11 * drive, -0.048 * coil - 0.176 * drive, -0.104 * coil + 0.185 * drive);
  shift.applyQuaternion(rot(pelvis.getParentNode()).invert());
  pelvis.setTranslation(shift.add(new Vector3(...pelvis.getTranslation())).toArray());
  const frame = { pose: new Map() };
  world(rig, frame, 'pelvis', mq(0, -0.36 * coil + 0.36 * drive).multiply(rot(pelvis)));
  for (const leg of feet) bend(rig, frame, leg.names, leg.ankle, leg.pole);
  const neck = rig.byName.get('neck');
  neck.setRotation(
    new Quaternion(...neck.getRotation()).multiply(mq(0.16 * coil - 0.23 * drive, 0.54 * coil - 0.5 * drive)).toArray(),
  );
}
function slash(rig, t, hit, walk) {
  const chest = rig.byName.get('chest');
  const up = Number.isFinite(hit) ? ease(t / (hit - 0.25)) : 0;
  const down = ease((t - hit + 0.135) / 0.24);
  const back = ease((t - hit - 0.34) / 0.706);
  const lift = up - down;
  const follow = down - back;
  const press = ease((t - hit + 0.275) / 0.31);
  const coil = up - press;
  const drive = press - ease((t - hit - 0.27) / 0.74);
  if (Number.isFinite(hit)) plant(rig, coil, drive);
  const swing = walk ? Math.sin(2 * Math.PI * t) : 0;
  const body = rig.byName.get('spine');
  body.setRotation(
    new Quaternion(...body.getRotation())
      .multiply(mq(-0.23 * coil + 0.44 * drive, -0.46 * coil + 0.4 * drive, 0.13 * coil - 0.16 * drive))
      .toArray(),
  );
  const at = pos(chest).add(
    new Vector3(
      -0.074 - 0.32 * lift + 0.31 * follow,
      -0.28 + 0.645 * lift - 0.092 * follow + 0.023 * swing,
      0.329 + 0.032 * lift + 0.106 * follow + 0.25 * (press - down),
    ),
  );
  const q = mq(
    -0.58 - 0.49 * lift + 1.078 * follow + 0.05 * swing,
    -0.44 - 1.23 * lift + 1.263 * follow,
    -0.22 - 0.47 * lift + 0.43 * follow,
  );
  const dir = new Vector3(0, 0, 1).applyQuaternion(q);
  const hands = ['r', 'l'].map((side) => {
    const [a, b, c] = ['upperarm_', 'forearm_', 'hand_'].map((prefix) => pos(rig.byName.get(prefix + side)));
    const sign = side === 'r' ? -1 : 1;
    const offset = new Vector3(sign * 0.032, 0.102, -0.016)
      .applyQuaternion(q)
      .addScaledVector(dir, sign < 0 ? 0.065 : -0.131);
    return { a, offset, reach: a.distanceTo(b) + b.distanceTo(c) - 0.015 };
  });
  withinReach(at, hands);
  arm(rig, 'r', at.clone().addScaledVector(dir, 0.065), q);
  arm(rig, 'l', at.addScaledVector(dir, -0.131), q);
}
function trail(rig, u, walk) {
  const beat = Math.sin(u * Math.PI * 2);
  const [a, b, c] = ['upperarm_r', 'forearm_r', 'hand_r'].map((name) => pos(rig.byName.get(name)));
  const length = a.distanceTo(b) + b.distanceTo(c) - 0.006 - 0.002 * beat;
  const wrist = new Vector3(-0.32, -0.9, -0.35 + (walk ? 0.071 : 0.017) * beat).setLength(length).add(a);
  const ground = walk ? 0.084 : 0.022;
  const palm = new Vector3(0.006, -0.106, 0.013);
  const tip = new Vector3(0, 0, 1.396).add(palm).applyQuaternion(mq(0, 0, -0.24));
  const pitch = Math.asin((wrist.y - ground) / Math.hypot(tip.y, tip.z)) + Math.atan2(tip.y, tip.z);
  const q = mq(pitch, -2.74 + 0.024 * beat, -0.24);
  arm(rig, 'r', wrist.add(palm.applyQuaternion(q)), q);
}
function write(doc, clip, times, tracks) {
  const buf = doc.getRoot().listBuffers()[0];
  const input = doc.createAccessor().setType('SCALAR').setBuffer(buf).setArray(times);
  for (const [ch, values] of tracks) {
    const old = ch.getSampler();
    const size = ch.getTargetPath() === 'rotation' ? 4 : 3;
    const acc = doc
      .createAccessor()
      .setBuffer(buf)
      .setType(size === 4 ? 'VEC4' : 'VEC3');
    if (size === 4) acc.setArray(Int16Array.from(values, (v) => Math.round(32767 * v))).setNormalized(true);
    else acc.setArray(new Float32Array(values));
    const s = doc.createAnimationSampler().setInput(input).setOutput(acc);
    clip.addSampler(s);
    ch.setSampler(s);
    if (!clip.listChannels().some((c) => c.getSampler() === old)) {
      clip.removeSampler(old);
      old.dispose();
    }
  }
}
function rebuild(doc, rig, clip, idle) {
  const attack = clip.getName() === 'Attack';
  const walk = clip.getName().startsWith('Walk');
  const duration = (a) => Math.max(...a.listSamplers().map((s) => s.getInput().getArray().at(-1)));
  const base = attack ? idle : clip;
  const seconds = duration(clip);
  const steps = Math.ceil(seconds * (attack ? 60 : 30));
  const times = Float32Array.from({ length: steps + 1 }, (_, i) => (seconds * i) / steps);
  const tracks = new Map(
    clip
      .listChannels()
      .filter(
        (c) =>
          c.getTargetPath() !== 'scale' && (attack || /^(upperarm|forearm|hand)_/.test(c.getTargetNode().getName())),
      )
      .map((c) => [c, []]),
  );
  for (const [i, time] of times.entries()) {
    const u = i / steps;
    for (const c of base.listChannels()) sample(c, u * duration(base));
    if (rig.knight) trail(rig, u, walk);
    else slash(rig, attack ? time : u, attack ? GLB_HEROES.blademaster.attack.hit : Number.POSITIVE_INFINITY, walk);
    record(tracks);
  }
  write(doc, clip, times, tracks);
}
function record(tracks) {
  for (const [c, out] of tracks) {
    const b = c.getTargetNode();
    if (c.getTargetPath() === 'translation') out.push(...b.getTranslation());
    else {
      const q = new Quaternion(...b.getRotation()).normalize();
      if (out.length && q.dot(new Quaternion().fromArray(out, out.length - 4)) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      out.push(...q.toArray());
    }
  }
}
export function shapeSwords(doc, id) {
  const root = doc.getRoot();
  const bones = root.listSkins()[0].listJoints();
  const rest = new Map(bones.map((n) => [n.getName(), rot(n)]));
  const byName = new Map(bones.map((n) => [n.getName(), n]));
  const rig = { byName, rest, knight: id === '07' };
  closeFists(doc, rig, bones);
  const clips = root.listAnimations();
  const idle = clips.find((c) => c.getName() === 'Idle');
  const saved = bones.map((n) => n.getMatrix().slice());
  const poses = rig.knight ? ['Idle', 'Walk', 'WalkFast'] : ['Attack', 'Idle', 'Walk'];
  for (const clip of clips) if (!poses.includes(clip.getName())) retainDirection(doc, clip, rig);
  for (const name of poses) {
    rebuild(
      doc,
      rig,
      clips.find((c) => c.getName() === name),
      idle,
    );
    for (const [i, b] of bones.entries()) b.setMatrix(saved[i]);
  }
}

// Unedited casts and skills were authored around a different hand axis.
function retainDirection(doc, clip, rig) {
  const original = rig.knight ? [-0.5, 0.52, -0.69] : [0.75, 0.02, -0.66];
  const spec = GLB_HEROES[rig.knight ? 'lichking' : 'blademaster'].props[0];
  const delta = new Quaternion().setFromUnitVectors(
    new Vector3(...spec.up).normalize(),
    new Vector3(...original).normalize(),
  );
  const c = clip
    .listChannels()
    .find((c) => c.getTargetNode().getName() === 'hand_r' && c.getTargetPath() === 'rotation');
  const s = c.getSampler();
  const out = [];
  for (let i = 0; i < s.getInput().getCount(); i++) {
    const q = new Quaternion(...s.getOutput().getElement(i, [])).normalize().multiply(delta);
    out.push(...q.toArray());
  }
  write(doc, clip, s.getInput().getArray().slice(), new Map([[c, out]]));
}
// Drive both wrists to the same patch of ground, then release back into the captured recovery.
export function kingSlam(doc) {
  const root = doc.getRoot();
  const bones = root.listSkins()[0].listJoints();
  const byName = new Map(bones.map((n) => [n.getName(), n]));
  const saved = bones.map((n) => n.getMatrix().slice());
  const clip = root.listAnimations().find((a) => a.getName() === 'Attack');
  const channels = clip.listChannels();
  for (const c of channels) sample(c, 0);
  const stance = new Map(['l', 'r'].map((s) => [s, rot(byName.get(`foot_${s}`))]));
  const tracks = new Map(
    channels
      .filter((c) =>
        c.getTargetNode().getName() === 'pelvis'
          ? c.getTargetPath() === 'translation'
          : /^(thigh|shin|foot|upperarm|forearm|hand)_/.test(c.getTargetNode().getName()) &&
            c.getTargetPath() === 'rotation',
      )
      .map((c) => [c, []]),
  );
  const duration = Math.max(...clip.listSamplers().map((s) => s.getInput().getArray().at(-1)));
  const times = Float32Array.from({ length: 181 }, (_, i) => (duration * i) / 180);
  for (const [i, t] of times.entries()) {
    for (const c of channels) sample(c, t);
    const u = i / 180;
    brace(byName, stance, u, ease);
    const w = ease((u - 0.4) / 0.098) - ease((u - 0.524) / 0.133);
    if (w > 0)
      for (const side of ['l', 'r']) {
        const sign = side === 'l' ? 1 : -1;
        const keys = ['upperarm_', 'forearm_', 'hand_'].map((k) => k + side);
        const target = pos(byName.get(keys[2])).lerp(new Vector3(sign * 0.215, 0.188, 1.05), w);
        bend({ byName }, { pose: new Map() }, keys, target);
      }
    record(tracks);
  }
  for (const [i, b] of bones.entries()) b.setMatrix(saved[i]);
  write(doc, clip, times, tracks);
}
function closeFists(doc, rig, bones) {
  const root = doc.getRoot();
  const ibm = root.listSkins()[0].getInverseBindMatrices();
  const space = new Matrix4()
    .fromArray(bones[0].getWorldMatrix())
    .multiply(new Matrix4().fromArray(ibm.getElement(0, [])));
  const inv = space.clone().invert();
  const pr = root.listMeshes()[0].listPrimitives()[0];
  const p = pr.getAttribute('POSITION');
  const normals = pr.getAttribute('NORMAL');
  const spec = rig.knight
    ? { radius: 0.05, start: 0.097, drift: 0.021, palm: [0.006], length: 0.096 }
    : { radius: 0.043, start: 0.101, drift: 0.035, palm: [0.032], length: 0.097 };
  for (let i = 0; i < p.getCount(); i++) {
    const name = bones[pr.getAttribute('JOINTS_0').getElement(i, [])[0]].getName();
    if (!/Hand|hand_/.test(name)) continue;
    const right = name.includes('Right') || name === 'hand_r';
    if (rig.knight && !right) continue;
    const origin = pos(rig.byName.get(right ? 'hand_r' : 'hand_l'));
    const v = new Vector3(...p.getElement(i, [])).applyMatrix4(space).sub(origin);
    if (v.y >= -spec.start) continue;
    const n = new Vector3(...normals.getElement(i, [])).transformDirection(space);
    curl(v, n, spec, right ? 1 : -1);
    p.setElement(i, v.add(origin).applyMatrix4(inv).toArray());
    normals.setElement(i, n.transformDirection(inv).toArray());
  }
  lockGrip(doc, rig);
}
function lockGrip(doc, rig) {
  for (const clip of doc.getRoot().listAnimations()) {
    const tracks = new Map();
    for (const c of clip.listChannels()) {
      const n = c.getTargetNode();
      if (c.getTargetPath() !== 'rotation' || !n.getName().includes('HandIndex')) continue;
      if (rig.knight && n.getName().includes('Left')) continue;
      tracks.set(c, [...n.getRotation(), ...n.getRotation()]);
    }
    const d = Math.max(...clip.listSamplers().map((s) => s.getInput().getArray().at(-1)));
    write(doc, clip, new Float32Array([0, d]), tracks);
  }
}
