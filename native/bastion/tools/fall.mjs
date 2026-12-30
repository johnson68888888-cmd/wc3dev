// Supply missing death clips according to the shape of each skeleton.
import * as T from 'three';
import { twist, world } from './legs.mjs';
import { resting, sleeves } from './rest.mjs';
import { KEYS, soft, standing } from './standing.mjs';

const Y = new T.Vector3(0, 1, 0);
// To its left and ahead of it: some models look along x, others along z.
const X = new T.Vector3(1, 0, 0);
const Z = new T.Vector3();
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
    turn(at(`Hem${s}1`), X, -0.4 * lag * give * (1 - 0.74 * over));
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
  const drapes = bones.filter((b) => /^[LR]Drape$/.test(b.name));
  return (_, t) => {
    const over = drop(t, 0.22, 0.7);
    for (const arm of arms) turn(arm, Z, (arm.name[0] === 'L' ? 1 : -1) * (0.3 * soft(t / 0.3) - 0.5 * over));
    turn(
      bones.find((b) => b.name === 'Head'),
      X,
      0.35 * soft(t / 0.3) - 0.5 * over,
    );
    // Roll across the train onto the shoulders. The hem folds at the hip as the back reaches the floor.
    const contact = drapes.length ? soft((t - 0.57) / 0.22) : 0;
    for (const fold of drapes) turn(fold, X, -0.105 * contact);
    return [X, -1.5 * over - 0.195 * contact];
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
// After impact the elbows spread, then the hands settle. Rotate both segments about their own
// joint so the reach is unchanged, even for a short body landing head first on a large pack.
function settle(start, end, side, slope, floor, ratio, blend) {
  if (!start || !end || !blend) return;
  const from = world(start);
  const bone = world(end).sub(from);
  const h = T.MathUtils.clamp((floor - from.y) / bone.length() + ratio, -0.89, 0.32);
  const dir = X.clone()
    .multiplyScalar(side)
    .addScaledVector(Z, slope)
    .setLength(Math.sqrt(1 - h * h));
  dir.y = h;
  const aim = new T.Quaternion().setFromUnitVectors(bone.normalize(), dir);
  twist(start, new T.Quaternion().slerp(aim, blend));
}

function relax(at, floor, t) {
  for (const [s, side] of [
    ['R', -1],
    ['L', 1],
  ]) {
    if (at('L_Thigh')) {
      const elbow = at(`${s}_Forearm`);
      const lag = side === 1 ? 0.035 : 0;
      settle(at(`${s}_Upperarm`), elbow, side, 0.62, floor, 0.52, soft((t - 0.37 - lag) / 0.37));
      settle(elbow, at(`${s}_Hand`), side, 0.14 + 0.32 * side, floor, 0.39, soft((t - 0.47 - lag) / 0.34));
    } else {
      for (let i = 0; i < 3; i++) {
        const elbow = at(`${s}${i}Elbow`);
        const slope = (i - 1) * 0.7;
        const w = soft((t - 0.43 - 0.038 * i) / 0.32);
        settle(at(`${s}${i}Arm`), elbow, side, slope, floor, 0.48, w);
        settle(elbow, at(`${s}${i}Wrist`), side, slope * 1.65, floor, 0.42, w * w);
      }
    }
  }
}
// With long trains behind the heels, let the back take the weight and the fabric fan out.
function train(at, t) {
  const seat = world(at('Hips'));
  const span = seat.distanceTo(world(at('Head')));
  const stop = soft((t - 0.47) / 0.29);
  turn(at('Head'), X, (at('Mane1') ? -0.08 : 0.07) * stop);
  turn(at('BraidL1'), X, -0.35 * stop);
  turn(at('BraidR1'), X, 0.08 * stop);
  turn(at('Mane1'), X, -0.56 * stop);
  turn(at('LockL1'), X, -0.77 * stop);
  turn(at('LockR1'), X, -0.12 * stop);
  turn(at('LockL1'), Y, 0.26 * stop);
  turn(at('LockR1'), Y, -0.31 * stop);
  turn(at('Back1'), X, -0.24 * stop);
  for (const [s, side] of [
    ['R', 1],
    ['L', -1],
  ]) {
    turn(at('Thigh' + s), X, -0.25 * stop);
    turn(at('Fall' + s + '1'), X, -(0.19 + side * 0.057) * stop);
    turn(at('Tail' + s + '1'), X, -(0.118 + side * 0.084) * stop);
    turn(at('Side' + s + '1'), X, 0.12 * stop);
  }
  return seat.y - span * (at('Back1') ? 0.52 : 0.55);
}

function touchDown(at, part, floor, t, rest) {
  if (t > 0.37 && (rest || at('R0Elbow'))) {
    let low = lowest(part);
    if (at('ThighL') && at('FallL1')) low = T.MathUtils.lerp(low, train(at, t), soft((t - 0.47) / 0.26));
    relax(at, low, t);
    rest?.(t, low);
  }
  return floor - lowest(part);
}

// The star mage and the summoned deity use a second humanoid naming convention.
// Treat their boot chains as legs. Their hair and train also have low tips and are not feet.
function joints(bones) {
  const joints = new Map(bones.map((b) => [b.name, b]));
  if (joints.has('ThighL') && joints.has('ArmL') && !joints.has('L_Thigh')) {
    for (const s of ['L', 'R']) {
      for (const [name, part] of Object.entries({
        Thigh: 'Thigh',
        Calf: 'Calf',
        Upperarm: 'Arm',
        Forearm: 'Fore',
        Hand: 'Hand',
      })) {
        joints.set(s + '_' + name, joints.get(part + s));
      }
    }
    joints.set('Spine02', joints.get('Chest'));
  }
  return (n) => joints.get(n);
}

export function fall(m, id, name = 'Death') {
  // A model with a death of its own keeps it.
  if (m.animations.some((c) => c.name === name)) return;
  const { bones, back } = standing(m);
  back();
  const at = joints(bones);
  // Some skeletons come in pieces: pelvis and waist each on their own.
  const tops = bones.filter((b) => !within(b));
  const root = at('BoneRoot') ?? at('tripoRoot') ?? tops[0];
  let heads = bones.filter((b) => /Head_[01]$/.test(b.name));
  if (!heads.length) heads = bones.filter((b) => b.name === 'Head');
  face(at, heads);
  const pose = manner(id, bones, at, heads);
  const floor = lowest(m.parts[0]);
  const rest =
    pose === biped
      ? resting(m.parts[0], m.parts[0].geometry.attributes.position.count, false, !!at('FallL1'))
      : sleeves(m.parts[0]);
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
    const rise = touchDown(at, m.parts[0], floor, i / KEYS, rest);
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
