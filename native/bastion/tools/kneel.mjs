// The father's own death, made from his bones in place of the model's stiff fall: both knees strike the ground, then
// arms, back and head sink. Used by barracks.mjs.
import * as T from 'three';
import { twist, world } from './legs.mjs';

const KEYS = 30;
const SIDES = [
  ['L', 'Left'],
  ['R', 'Right'],
];
const soft = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
/** Turns a bone so that the next joint lies `share` of the way towards `dir`. */
function point(bone, next, dir, share = 1) {
  const now = world(next).sub(world(bone)).normalize();
  const to = now
    .clone()
    .lerp(new T.Vector3(...dir).normalize(), share)
    .normalize();
  twist(bone, new T.Quaternion().setFromUnitVectors(now, to));
}
const bend = (bone, angle) => twist(bone, new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), angle));
/** All bones as they stand at the start of the idle clip, and the way back to that. */
function standing(m) {
  const bones = [];
  m.scene.traverse((o) => o.isBone && bones.push(o));
  const mixer = new T.AnimationMixer(m.scene);
  mixer.clipAction(m.animations.find((c) => c.name === 'Idle')).play();
  mixer.update(0);
  const rest = bones.map((b) => [b.position.clone(), b.quaternion.clone()]);
  mixer.stopAllAction();
  mixer.uncacheRoot(m.scene);
  const back = () => {
    for (const [k, b] of bones.entries()) {
      b.position.copy(rest[k][0]);
      b.quaternion.copy(rest[k][1]);
    }
    m.scene.updateMatrixWorld(true);
  };
  return { bones, back };
}
/** He gives way slowly and strikes the ground at half time. */
function fall(at, down, bow) {
  const pelvis = at('Pelvis');
  const thigh = world(at('LeftUpLeg')).distanceTo(world(at('LeftLeg')));
  const shin = world(at('LeftLeg')).distanceTo(world(at('FootL')));
  const a = 0.95 * Math.sin(Math.PI * down) + 0.1 * down;
  const b = 1.5 * down;
  const lift = world(at('FootL')).y - world(at('LeftUpLeg')).y + world(pelvis).y;
  const seat = world(pelvis);
  const share = soft(down * 4);
  seat.y += (thigh * Math.cos(a) + shin * Math.cos(b) + lift - seat.y) * share;
  pelvis.position.copy(pelvis.parent.worldToLocal(seat));
  pelvis.updateMatrixWorld(true);
  for (const [s, side] of SIDES) {
    const out = Math.sign(world(at(`${side}UpLeg`)).x - seat.x) * 0.16;
    point(at(`${side}UpLeg`), at(`${side}Leg`), [out, -Math.cos(a), Math.sin(a)], share);
    point(at(`${side}Leg`), at(`Foot${s}`), [0, -Math.cos(b), -Math.sin(b)], share);
    point(at(`Foot${s}`), at(`${side}ToeBase`), [0, -0.45, -0.9], down);
    point(at(`${side}Arm`), at(`${side}ForeArm`), [out * 1.7, -1, 0.12], bow);
    point(at(`${side}ForeArm`), at(`Wrist${s}`), [out * 0.6, -1, 0.3], bow);
  }
}
/** Back and head sink, with a jolt when the knees strike. */
function sink(at, t, bow) {
  const jolt = 0.06 * Math.exp(-(((t - 0.53) / 0.05) ** 2));
  for (const [name, far] of [
    ['Spine', 0.22],
    ['Spine1', 0.24],
    ['Neck', 0.34],
    ['Head', 0.3],
  ])
    bend(at(name), far * bow + jolt);
  for (const name of ['WingL', 'WingR']) bend(at(name), -0.3 * bow);
}
export function kneel(m) {
  const at = (name) => m.scene.getObjectByName(name);
  const { bones, back } = standing(m);
  const times = [];
  const rows = bones.map(() => []);
  const hips = [];
  for (let i = 0; i <= KEYS; i++) {
    const t = i / KEYS;
    const bow = soft((t - 0.38) / 0.62);
    back();
    fall(at, Math.min(1, t / 0.5) ** 1.7, bow);
    sink(at, t, bow);
    times.push(t);
    for (const [k, bone] of bones.entries()) rows[k].push(...bone.quaternion.toArray());
    hips.push(...at('Pelvis').position.toArray());
  }
  back();
  const tracks = bones.map((b, k) => new T.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, rows[k]));
  tracks.push(new T.VectorKeyframeTrack('Pelvis.position', times, hips));
  const old = m.animations.findIndex((c) => c.name === 'Die');
  m.animations.splice(old, 1, new T.AnimationClip('Die', 1, tracks));
}
