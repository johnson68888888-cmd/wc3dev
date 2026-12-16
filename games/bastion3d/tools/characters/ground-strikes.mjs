// Bake ground contacts into the clip, preserving the original upper-body performance and weapon tracks.
import { Quaternion, Vector3 } from 'three/webgpu';
import { sample, write } from './joint-curves.mjs';
import { bend, world } from './mixamo-fit.mjs';
import { pos, rot } from './mixamo-source.mjs';

// The moving foot lifts first, settles before contact and only returns during recovery.
const stride = {
  guardsman: ['Right', 0.03, 0.62, 0.12],
  firebearer: ['Left', 0.02, 0.34, 0.125],
  runner: ['Right', -0.065, 0.32, 0.155],
  elite: ['Left', 0.044, 0.23, 0.085],
  'iron-guard': ['Right', -0.02, 0.61, 0.16],
  'frost-knight': ['Left', 0.09, 0.35, 0.14],
};
const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));
function target(leg, step, t) {
  const at = leg.at.clone();
  if (!step || leg.side !== step[0]) return at;
  const u = ease((t - 0.09) / 0.285) - ease((t - 0.715) / 0.26);
  return at.add(new Vector3(step[1] * u, Math.sin(Math.PI * u) * step[3], step[2] * u));
}
function anchor(rig, side) {
  const suffix = side[0].toLowerCase();
  const keys = rig.hero
    ? ['thigh_', 'shin_', 'foot_'].map((k) => k + suffix)
    : [`${side}UpLeg`, `${side}Leg`, `Foot${side[0]}`];
  const joints = keys.map((k) => rig.byName.get(k));
  const [hip, knee, at] = joints.map(pos);
  const line = at.clone().sub(hip).normalize();
  const pole = knee.clone().sub(hip);
  pole.addScaledVector(line, -pole.dot(line));
  if (pole.length() < 0.03) pole.set(side === 'Left' ? 0.36 : -0.36, 0, 1);
  const toe = `${(rig.hero ? 'mixamorig:' : '') + side}ToeBase`;
  return {
    side,
    keys,
    hip: joints[0],
    pole: pole.normalize(),
    at,
    q: rot(joints[2]),
    span: hip.distanceTo(knee) + knee.distanceTo(at) - 0.002,
    rest: joints.map((b) => b.getRotation().slice()),
    toe,
    toeQ: rig.byName.get(toe).getRotation().slice(),
  };
}
function support(rig, step, t) {
  const { legs, pelvis, byName } = rig;
  let drop = 0;
  for (const leg of legs) {
    const goal = target(leg, step, t);
    leg.goal = goal;
    const d = pos(leg.hip).sub(goal);
    drop = Math.max(drop, d.y - Math.sqrt(Math.max(0, leg.span ** 2 - d.x * d.x - d.z * d.z)));
  }
  if (drop > 0) {
    const delta = new Vector3(0, -drop, 0);
    if (pelvis.getParentNode()) delta.applyQuaternion(rot(pelvis.getParentNode()).invert());
    pelvis.setTranslation(delta.add(new Vector3(...pelvis.getTranslation())).toArray());
  }
  const f = { pose: new Map() };
  for (const leg of legs) {
    for (const [i, key] of leg.keys.entries()) byName.get(key).setRotation(leg.rest[i]);
    bend(rig, f, leg.keys, leg.goal, leg.pole.clone());
    world(rig, f, leg.keys[2], leg.q);
    byName.get(leg.toe).setRotation(leg.toeQ);
  }
}
function append(ch, values) {
  const node = ch.getTargetNode();
  if (ch.getTargetPath() === 'translation') return values.push(...node.getTranslation());
  const q = new Quaternion(...node.getRotation()).normalize();
  if (values.length && q.dot(new Quaternion().fromArray(values, values.length - 4)) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
  values.push(...q.toArray());
}
function bake(doc, rig, clip, step) {
  const channels = clip.listChannels();
  const length = Math.max(...channels.map((c) => c.getSampler().getInput().getArray().at(-1)));
  const frames = rig.hero ? Math.ceil(length * 90) : 40;
  const times = Float32Array.from({ length: frames + 1 }, (_, i) => (length * i) / frames);
  const rotKeys = rig.legs.flatMap((l) => [...l.keys, l.toe]);
  const tracks = new Map();
  for (const c of channels) {
    if (
      (c.getTargetPath() === 'rotation' && rotKeys.includes(c.getTargetNode().getName())) ||
      (c.getTargetPath() === 'translation' && c.getTargetNode() === rig.pelvis)
    )
      tracks.set(c, []);
  }
  if (tracks.size !== 9) throw Error(`Incomplete stance ${clip.getName()} ${tracks.size}`);
  for (const [i, time] of times.entries()) {
    for (const c of channels) sample(c, time);
    support(rig, step, i / frames);
    for (const [ch, values] of tracks) append(ch, values);
  }
  write(doc, clip, times, tracks, rig.hero);
}

export async function groundStrikes(doc, name) {
  const root = doc.getRoot();
  const byName = new Map(root.listNodes().map((n) => [n.getName(), n]));
  const rest = new Map(root.listNodes().map((n) => [n, n.getMatrix()]));
  const hero = byName.has('pelvis');
  const pelvis = byName.get(hero ? 'pelvis' : 'Pelvis');
  const rig = { byName, pelvis, hero };
  const idle = root.listAnimations().find((a) => a.getName() === 'Idle');
  for (const c of idle.listChannels()) sample(c, 0);
  rig.legs = ['Left', 'Right'].map((s) => anchor(rig, s));
  for (const clip of root.listAnimations()) {
    if (!['Idle', 'Attack', 'Cast', 'Slam', 'Roar', 'Spin'].includes(clip.getName())) continue;
    for (const [node, m] of rest) node.setMatrix(m);
    const step = ['Attack', 'Slam'].includes(clip.getName()) ? stride[name] : undefined;
    bake(doc, rig, clip, step);
  }
  for (const [node, m] of rest) node.setMatrix(m);
  for (const a of root.listAccessors()) if (a.listParents().length === 1) a.dispose();
}
