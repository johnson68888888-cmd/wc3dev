// A rigid weapon turning through a wide angle needs a curved path between the baked wrist poses.
// Capture the actual weapon matrices, including socket offsets and each wielder's hand orientation.
import { readFileSync as read } from 'node:fs';
import { deflateSync } from 'node:zlib';
import * as T from 'three';
import { emit, geom } from '../../../experiments/godot-siege/baker.mjs';
import { contactPoint } from './brace.mjs';
import { supportWeight } from './grasp.mjs';
import { world } from './legs.mjs';

const plans = JSON.parse(read('native/bastion/data/bake/swings.json'));
const v = () => new T.Vector3();

// An axis times the turn in radians. The two offsets adjust direction and grip at mid-swing.
export function path(a, b, bend = []) {
  const m = b.matrix.clone().multiply(a.matrix.clone().invert());
  const end = a.pivot.clone().applyMatrix4(m);
  const q = new T.Quaternion();
  const size = v();
  m.decompose(v(), q, size);
  if (size.distanceTo(v().setScalar(1)) > 0.001) throw Error('Only rigid equipment can follow a swing');
  const turn = v().set(q.x, q.y, q.z);
  const angle = 2 * Math.atan2(turn.length(), Math.abs(q.w));
  const arc = bend[3] ? angle - 2 * Math.PI : angle;
  turn.setLength(q.w < 0 ? -arc : arc);
  const bias = bend.length ? bend.slice(0, 3) : [0, 0, 0];
  const shift = bend.length === 7 ? bend.slice(4) : [0, 0, 0];
  return [...a.pivot.toArray(), ...end.toArray(), ...turn.toArray(), ...bias, ...shift].map((x) => +x.toFixed(6));
}

// Two channels for finger rotations and two for wrist travel. A sleeve carries less of
// a displacement as it approaches the elbow. Some rigs have sibling bones under Root.
function carry(skeleton, name) {
  const { bones, boneInverses } = skeleton;
  const bone = bones.find((b) => b.name === name);
  if (!bone) throw Error('Unknown swing pivot ' + name);
  const elbow = bone.parent?.name === 'Root' ? bones.find((b) => b.name === 'Fore' + name.at(-1)) : bone.parent;
  const bind = (b) => v().setFromMatrixPosition(boneInverses[bones.indexOf(b)].clone().invert());
  const wrist = bind(bone);
  const base = bind(elbow);
  const axis = wrist.sub(base);
  axis.divideScalar(axis.lengthSq());
  const channel = bones.map((start) => {
    for (let b = start; b?.isBone; b = b.parent) {
      if (b === bone) return 2;
      if (b === elbow) return name === 'Chest' ? 0 : 1;
    }
    return 0;
  });
  return { channel, along: (p) => T.MathUtils.clamp(p.clone().sub(base).dot(axis), 0, 1) };
}
function addGrip(mask, i, spans, point, j, index, weights) {
  for (let k = 0; k < 4; k++) {
    const joint = index.getComponent(j, k);
    const w = weights.getComponent(j, k);
    if (!w) continue;
    for (const [s, span] of spans.entries()) {
      const region = span.channel[joint];
      if (!region) continue;
      if (region === 2) mask[4 * i + s] += w;
      mask[4 * i + 2 + s] += region === 2 ? w : w * (0.29 + 0.71 * span.along(point));
    }
  }
}

export function hands(part, ids, names) {
  const { position, skinIndex: index, skinWeight: weights } = part.geometry.attributes;
  const spans = names.map((name) => carry(part.skeleton, name));
  const mask = new Float32Array(ids.length * 4);
  const point = v();
  for (const [i, j] of ids.entries()) {
    point.fromBufferAttribute(position, j);
    addGrip(mask, i, spans, point, j, index, weights);
  }
  for (const [s, name] of names.entries())
    if (!mask.some((w, j) => j % 4 === s && w > 0.5)) throw Error('Empty grip ' + name);
  return deflateSync(Buffer.from(mask.buffer)).toString('base64');
}
function gloves(key, part, ids) {
  const gear = Object.entries(plans).filter(([, plan]) => plan.wearer === key);
  if (!gear.length) return;
  const [first, grip] = gear[0];
  const items = gear.map(([name]) => name);
  const bones = gear.map(([, data]) => data.pivot ?? data.hand);
  if (grip.support) {
    items.push(first);
    bones.push(grip.support);
  }
  if (bones.length > 2) throw Error('Multiple props on one palm: ' + key);
  // Socketed heroes emit their equipment before the body. A fixed second grip follows every turn.
  const together = grip.twoHanded ? Object.keys(grip.turns).map(Number) : [];
  const weights = grip.fabric ? carried(ids.length) : hands(part, ids, bones);
  geom[key].gloves = { items, weights, together };
}

// All of the standard turns about the chest harness. Blend the cloth in that moving frame
// so its hem can still flutter while the pole travels around the cloak between two samples.
function carried(count) {
  const mask = new Float32Array(count * 4);
  for (let i = 0; i < mask.length; i += 2) mask[i] = 1;
  return deflateSync(Buffer.from(mask.buffer)).toString('base64');
}

// A free hand must not orbit the other wrist when the blade crosses the chest.
// The lower fist only follows the weapon while it holds the shaft at both ends of a step.
export function lowerGrip(model, plan, hand) {
  if (!plan.support || plan.twoHanded) return () => false;
  const find = (name) => model.scene.getObjectByName(name);
  const support = ['UpperL', 'ForeL', plan.support].map(find);
  const handle = find('Blade') ?? find('Held');
  return (i) =>
    supportWeight(
      handle,
      hand,
      support,
      contactPoint(plan.wearer, i, handle, support[2]),
      contactPoint(plan.wearer, i, handle, hand, 1),
    ) > 0.99;
}

export function swing(model, key, part, triangles, poses, generate) {
  const plan = plans[key];
  if (!plan) {
    const ids = emit(key, part, triangles, poses, generate);
    gloves(key, part, ids);
    return ids;
  }
  const grip = model.scene.getObjectByName(plan.pivot ?? plan.hand);
  // A bare claw can turn around its own wrist. For a fast spin, turn the entire upper
  // body around the chest so the shoulders do not cut straight through the rib cage.
  const bare = key === plan.wearer;
  if (!grip || !!part.isSkinnedMesh !== bare) throw Error('Missing grip on ' + key);
  const supporting = lowerGrip(model, plan, grip);
  const samples = [];
  const ids = emit(key, part, triangles, poses, (write) =>
    generate((i, matrix = part.matrixWorld) => {
      const blade = model.scene.getObjectByName('Blade');
      const pivot = blade && plan.support ? contactPoint(plan.wearer, i, blade, grip, 1) : world(grip);
      const pose = bare
        ? new T.Matrix4().compose(pivot, grip.getWorldQuaternion(new T.Quaternion()), v().setScalar(1))
        : matrix.clone();
      samples[i] = { pivot, matrix: pose, both: supporting(i) };
      write(i, matrix);
    }),
  );
  if (bare) gloves(key, part, ids);
  geom[key].swings = Object.entries(plan.turns).map(([index, bend]) => {
    const i = Number(index);
    if (samples[i].both && samples[i + 1].both) geom[plan.wearer].gloves.together.push(i);
    return [i, ...path(samples[i], samples[i + 1], bend)];
  });
  return ids;
}
