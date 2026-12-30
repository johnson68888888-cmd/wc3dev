// Widens the walk of soldiers whose model only has short, hurried steps with one foot set before the other. The thighs
// swing further about their mean, the ankles move out under the hips. Soles and hips keep their height. For art.mjs.
import * as T from 'three';

const KEYS = 40;
const UP = new T.Vector3(0, 1, 0);
export const world = (o) => o.getWorldPosition(new T.Vector3());
const turned = (o) => o.getWorldQuaternion(new T.Quaternion());
const find = (m, names) => names.map((n) => m.scene.getObjectByName(n)).find(Boolean);
const leg = (m, side, s) => [
  find(m, [`${side}UpLeg`, `Thigh${s}`]),
  find(m, [`${side}Leg`, `Shin${s}`]),
  find(m, [`Foot${s}`]),
  find(m, [`${side}ToeBase`, `Toe${s}`]),
];
/** Turns `bone` by `q`, given in the world, about its own joint. */
export function twist(bone, q) {
  const parent = turned(bone.parent);
  bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
  bone.updateMatrixWorld(true);
}
/** The same turn, `k` times as far. */
export function further(q, k) {
  const p = q.w < 0 ? new T.Quaternion(-q.x, -q.y, -q.z, -q.w) : q;
  const half = Math.acos(Math.min(1, p.w));
  const s = Math.sin(half);
  if (s < 1e-6) return p.clone();
  return new T.Quaternion().setFromAxisAngle(new T.Vector3(p.x / s, p.y / s, p.z / s), 2 * half * k);
}
/** The mean stand of each thigh over the clip. */
function means(legs, at) {
  const sums = legs.map(() => new T.Vector4(0, 0, 0, 0));
  for (let i = 0; i < KEYS; i++) {
    at(i);
    for (const [k, [thigh]] of legs.entries()) {
      const q = new T.Vector4(...thigh.quaternion.toArray());
      sums[k].addScaledVector(q, q.dot(sums[k]) < 0 ? -1 : 1);
    }
  }
  return sums.map((v) => new T.Quaternion(...v.normalize().toArray()));
}
/** Swings one thigh `swing` times as far about `mean` and moves its ankle out; the sole keeps its bearing. */
function stride([thigh, , foot], mean, middle, k, { swing, apart }) {
  const sole = turned(foot);
  const own = mean.clone().invert().multiply(thigh.quaternion);
  thigh.quaternion.copy(mean).multiply(further(own, swing));
  thigh.updateMatrixWorld(true);
  const [hip, ankle] = [world(thigh), world(foot)];
  const side = Math.sign(hip.x - middle) || (k ? -1 : 1);
  const gap = side * apart - (ankle.x - middle);
  const angle = Math.asin(Math.max(-0.5, Math.min(0.5, gap / Math.max(0.2, hip.y - ankle.y))));
  twist(thigh, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), angle));
  twist(foot, sole.multiply(turned(foot).invert()));
}
/** Puts the clip together from the keys of the bent bones and the untouched tracks of the old one. */
function replace(m, walk, times, out, pelvis) {
  const fresh = [...out].map(([bone, row]) =>
    bone === pelvis
      ? new T.VectorKeyframeTrack(`${bone.name}.position`, times, row)
      : new T.QuaternionKeyframeTrack(`${bone.name}.quaternion`, times, row),
  );
  const names = new Set(fresh.map((t) => t.name));
  const clip = new T.AnimationClip('Walk', walk.duration, [...walk.tracks.filter((t) => !names.has(t.name)), ...fresh]);
  m.animations.splice(m.animations.indexOf(walk), 1, clip);
}
/** Gives `m` a new Walk whose thighs swing `swing` times as far, ankles `apart` metres from the middle of the body. */
export function widen(m, how) {
  const walk = m.animations.find((c) => c.name === 'Walk');
  const legs = [leg(m, 'Left', 'L'), leg(m, 'Right', 'R')];
  const pelvis = m.scene.getObjectByName('Pelvis');
  const mixer = new T.AnimationMixer(m.scene);
  const action = mixer.clipAction(walk).setLoop(T.LoopOnce, 1);
  action.clampWhenFinished = true;
  const at = (i) => {
    action.reset().play();
    action.time = ((walk.duration * i) / KEYS) * 0.999999;
    mixer.update(0);
    m.scene.updateMatrixWorld(true);
  };
  const mean = means(legs, at);
  const low = () => Math.min(...legs.flatMap(([, , foot, toe]) => [world(foot).y, world(toe).y]));
  const times = [];
  const out = new Map([...legs.flatMap(([thigh, , foot]) => [thigh, foot]), pelvis].map((b) => [b, []]));
  for (let i = 0; i <= KEYS; i++) {
    // Every pose starts from the clip's own, never from the one bent before it.
    mixer.stopAllAction();
    at(i);
    const was = low();
    const middle = world(pelvis).x;
    for (const [k, one] of legs.entries()) stride(one, mean[k], middle, k, how);
    const rise = pelvis.parent.worldToLocal(world(pelvis).addScaledVector(UP, was - low()));
    pelvis.position.copy(rise);
    pelvis.updateMatrixWorld(true);
    times.push((walk.duration * i) / KEYS);
    for (const [bone, row] of out) row.push(...(bone === pelvis ? bone.position : bone.quaternion).toArray());
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(m.scene);
  replace(m, walk, times, out, pelvis);
}
