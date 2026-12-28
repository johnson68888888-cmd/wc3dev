// A death for models that come without one, made from their bones. Two-legged ones buckle at the knees and fall on
// their backs; beasts go down on folded legs and roll over onto a side, insects onto the back with their legs drawn in.
// Every pose rests on the ground. Used by guards.mjs and colossi.mjs.
import * as T from 'three';
import { twist, world } from './legs.mjs';

const KEYS = 30;
const Y = new T.Vector3(0, 1, 0);
// To its left and ahead of it: some models look along x, others along z.
const X = new T.Vector3(1, 0, 0);
const Z = new T.Vector3();
const soft = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
const turn = (bone, axis, angle) => bone && twist(bone, new T.Quaternion().setFromAxisAngle(axis, angle));
/** Falling gathers speed, strikes at `end` and comes to rest with one small rebound. */
const drop = (t, begin, end) => {
  const u = Math.min(1, Math.max(0, (t - begin) / (end - begin)));
  const after = Math.max(0, (t - end) / (1 - end));
  return u * u - 0.05 * Math.sin(Math.PI * Math.min(1, after * 1.8)) * (1 - after);
};
function face(at, heads) {
  X.set(1, 0, 0);
  if (at('L_Thigh')) X.subVectors(world(at('L_Thigh')), world(at('R_Thigh')));
  else if (heads.length) {
    const p = world(heads[0]);
    X.set(p.z, 0, -p.x);
  }
  // The nearest axis: a body in mid-stride stands a little askew.
  if (Math.abs(X.x) > Math.abs(X.z)) X.set(Math.sign(X.x), 0, 0);
  else X.set(0, 0, Math.sign(X.z));
  Z.crossVectors(X, Y);
}
function biped(at, t) {
  const give = soft(t / 0.32);
  const over = drop(t, 0.2, 0.68);
  for (const [s, side, lag] of [
    ['L', 1, 1],
    ['R', -1, 0.72],
  ]) {
    turn(at(`${s}_Thigh`), X, -0.95 * lag * give * (1 - 0.62 * over));
    turn(at(`${s}_Thigh`), Z, side * 0.16 * over);
    turn(at(`${s}_Calf`), X, 1.45 * lag * give * (1 - 0.66 * over));
    turn(at(`${s}_Upperarm`), Z, side * (0.25 * give + 0.62 * lag * over));
    turn(at(`${s}_Forearm`), X, 0.3 * over);
  }
  turn(at('Waist'), X, 0.2 * give - 0.24 * over);
  turn(at('Spine02'), X, 0.18 * give - 0.24 * over);
  turn(at('Head'), X, 0.3 * give - 0.4 * over);
  turn(at('Head'), Y, 0.6 * over);
  return [X, -1.52 * over];
}
/** Each leg from the joint at the trunk to the foot, by where the bones stand. */
function limbs(bones, tall) {
  const out = new Map();
  for (const foot of bones) {
    const p = world(foot);
    if (p.y > 0.16 * tall || foot.children.some((c) => c.isBone)) continue;
    const chain = [foot];
    while (chain[0].parent?.isBone && world(chain[0].parent).y > world(chain[0]).y - 0.02 * tall) {
      if (world(chain[0]).y > 0.62 * tall || Math.abs(world(chain[0].parent).dot(X)) < 0.02 * tall) break;
      chain.unshift(chain[0].parent);
    }
    if (chain.length > 2)
      out.set(chain[0], { chain, side: Math.sign(world(chain[0]).dot(X) || p.dot(X)), fore: p.dot(Z) > 0 });
  }
  return [...out.values()];
}
function curl({ chain: [hip, knee], side }, _, __, t) {
  turn(hip, Z, -side * 0.55 * soft((t - 0.4) / 0.6));
  turn(knee, Z, -side * 0.5 * soft((t - 0.5) / 0.5));
}
function fold({ chain: [hip, knee], side, fore }, give, over) {
  turn(hip, X, (fore ? -0.6 : 0.5) * give * (1 - 0.35 * over));
  turn(knee, X, (fore ? 1 : -0.85) * give * (1 - 0.55 * over));
  // The legs that end up above sink towards the others.
  if (side > 0) turn(hip, Z, -0.3 * over);
}
/** A bulk that wide cannot roll: its legs give way outwards, one side first, and it drops on its belly. */
const sprawl = (legs, heads) => (_, t) => {
  for (const {
    chain: [hip, knee],
    side,
    fore,
  } of legs) {
    const u = drop(t, side > 0 ? 0.05 : 0.18, side > 0 ? 0.55 : 0.66);
    turn(hip, Z, side * 1.15 * u);
    turn(hip, X, (fore ? -0.35 : 0.3) * u);
    turn(knee, Z, -side * 0.25 * u);
  }
  for (const head of heads) turn(head, X, 0.3 * drop(t, 0.3, 0.72));
  return [Z, -0.16 * Math.sin(Math.PI * Math.min(1, t / 0.66)) - 0.07 * drop(t, 0.2, 0.7)];
};
const beast = (legs, heads, roll) => (_, t) => {
  const give = soft(t / 0.34);
  const over = drop(t, 0.18, 0.66);
  for (const l of legs) (roll > 2 ? curl : fold)(l, give, over, t);
  for (const head of heads) {
    turn(head, X, 0.14 * give);
    if (roll < 2) turn(head, Z, 0.1 * over);
  }
  return [Z, roll * over];
};
/** The lowest point of the body as it stands. */
function lowest(part) {
  const p = new T.Vector3();
  const n = part.geometry.attributes.position.count;
  part.skeleton.update();
  let low = Number.POSITIVE_INFINITY;
  for (let i = 0; i < n; i += Math.max(1, n >> 14)) {
    part.getVertexPosition(i, p).applyMatrix4(part.matrixWorld);
    low = Math.min(low, p.y);
  }
  return low;
}
const shift = (bone, p) => {
  bone.position.copy(bone.parent.worldToLocal(p));
  bone.updateMatrixWorld(true);
};
const within = (o) => o.parent && (o.parent.isBone || within(o.parent));
/** One that hovers in a long dress sinks and tips over backwards, its arms following late. */
const hover = (bones) => {
  const arms = bones.filter((b) => /^[LR]\dArm$/.test(b.name));
  return (_, t) => {
    const over = drop(t, 0.22, 0.7);
    for (const arm of arms) turn(arm, Z, (arm.name[0] === 'L' ? 1 : -1) * (0.3 * soft(t / 0.3) - 0.5 * over));
    turn(
      bones.find((b) => b.name === 'Head'),
      X,
      0.35 * soft(t / 0.3) - 0.5 * over,
    );
    return [X, -1.5 * over];
  };
};
const BULKY = ['U02'];
const INSECTS = ['web-spider', 'iron-stag-beetle'];
/** How this one falls, by its limbs. */
function manner(id, bones, at, heads) {
  if (at('L_Thigh')) return biped;
  const legs = limbs(bones, Math.max(...bones.map((b) => world(b).y)));
  if (BULKY.includes(id)) return sprawl(legs, heads);
  return legs.length ? beast(legs, heads, INSECTS.includes(id) ? 2.95 : 1.46) : hover(bones);
}
export function fall(m, id, name = 'Death') {
  // A model with a death of its own keeps it.
  if (m.animations.some((c) => c.name === name)) return;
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
  back();
  const at = (n) => bones.find((b) => b.name === n);
  // Some skeletons come in pieces: pelvis and waist each on their own.
  const tops = bones.filter((b) => !within(b));
  const root = at('BoneRoot') ?? at('tripoRoot') ?? tops[0];
  let heads = bones.filter((b) => /Head_[01]$/.test(b.name));
  if (!heads.length) heads = bones.filter((b) => b.name === 'Head');
  face(at, heads);
  const pose = manner(id, bones, at, heads);
  const floor = lowest(m.parts[0]);
  const times = [];
  const rows = bones.map(() => []);
  const seats = tops.map(() => []);
  for (let i = 0; i <= KEYS; i++) {
    back();
    const [axis, angle] = pose(at, i / KEYS);
    const pivot = world(root);
    for (const b of tops) {
      const p = world(b).sub(pivot).applyAxisAngle(axis, angle).add(pivot);
      turn(b, axis, angle);
      shift(b, p);
    }
    const rise = floor - lowest(m.parts[0]);
    for (const b of tops) shift(b, world(b).setY(world(b).y + rise));
    times.push(i / KEYS);
    for (const [k, b] of bones.entries()) rows[k].push(...b.quaternion.toArray());
    for (const [k, b] of tops.entries()) seats[k].push(...b.position.toArray());
  }
  back();
  const tracks = bones.map((b, k) => new T.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, rows[k]));
  for (const [k, b] of tops.entries()) tracks.push(new T.VectorKeyframeTrack(`${b.name}.position`, times, seats[k]));
  m.animations.push(new T.AnimationClip(name, 1, tracks));
}
