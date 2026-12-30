// Separate the two sides of the warlock's falling gown, and the guard's heavy shoulder cloak.
import * as T from 'three';
import { world } from './legs.mjs';
import { fitted, place, turned } from './limbs.mjs';
import { panels } from './panels.mjs';

const v = (...a) => new T.Vector3(...a);
const tilt = (angle) => new T.Quaternion().setFromAxisAngle(v(0, 0, 1), angle);
const smooth = T.MathUtils.smoothstep;

function hemJoint(original, name, boot, shin, tail) {
  if (boot) return name.startsWith('Tail') ? shin : original;
  return name.startsWith('Foot') || name.startsWith('Shin') ? tail : original;
}

// The tips of the warlock's robe were skinned to his boots. Match connected panels
// across UV seams, keeping the soles and ankle plates on their original joints.
export function hemWeights(part) {
  const { position, skinIndex: index } = part.geometry.attributes;
  const points = Array.from({ length: position.count }, (_, i) => new T.Vector3().fromBufferAttribute(position, i));
  const group = panels(points, part.geometry.index.array, 1.48);
  const boots = new Set(group.filter((_, i) => points[i].y < 0.08));
  const bones = part.skeleton.bones;
  const tail = bones.findIndex((b) => b.name === 'TailB');
  const left = bones.findIndex((b) => b.name === 'ShinL');
  const right = bones.findIndex((b) => b.name === 'ShinR');
  if (left < 0 || right < 0 || tail === -1 || boots.size !== 2) throw Error('Warlock robe or feet changed');
  for (const [i, point] of points.entries()) {
    if (point.y >= 1.48) continue;
    const boot = boots.has(group[i]);
    const shin = point.z > 0 ? right : left;
    for (let j = 0; j < 4; j++) {
      const b = index.getComponent(i, j);
      index.setComponent(i, j, hemJoint(b, bones[b].name, boot, shin, tail));
    }
  }
}

function panelsAt(i, index, weight, hip, back, edge) {
  let front = 0;
  let rear = 0;
  let main = 0;
  for (let j = 0; j < 4; j++) {
    const w = weight.getComponent(i, j);
    const b = index.getComponent(i, j);
    if (b === hip) front += w;
    else if (b === back) rear += w;
    else if (b === edge) main += w;
  }
  return [front, rear, main];
}

function skirt(part) {
  const { bones, boneInverses } = part.skeleton;
  const { position, skinIndex: index, skinWeight: weight } = part.geometry.attributes;
  const at = (name) => bones.findIndex((b) => b.name === name);
  const hip = at('Lap');
  const hinge = new T.Bone();
  hinge.name = 'KneeFold';
  const bind = new T.Matrix4().makeTranslation(0.35, 1.93, 0);
  boneInverses[hip].clone().multiply(bind).decompose(hinge.position, hinge.quaternion, hinge.scale);
  bones[hip].add(hinge);
  const back = at('TailA');
  const edge = at('TailB');
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y > 3.42) continue;
    const mix = 1 - smooth(y, 1.68, 2.35);
    const [front, rear, main] = panelsAt(i, index, weight, hip, back, edge);
    if (rear + main > 0.55) {
      const fall = smooth(y, 1.39, 2.7);
      const belt = smooth(y, 3.0, 3.71) * 0.52;
      index.setXYZW(i, at('Hips'), back, edge, 0);
      weight.setXYZW(i, belt, fall * (1 - belt), 1 - fall, 0);
      continue;
    }
    if (y > 2.39 || front + rear + main < 0.98) continue;
    index.setXYZW(i, hip, bones.length, back, edge);
    // Move the small remaining thigh influence to the fold with the rest of the lap.
    const panel = 1 - rear - main;
    weight.setXYZW(i, panel * (1 - mix), panel * mix, rear * (1 - mix), main + rear * mix);
  }
  part.bind(new T.Skeleton(bones.concat(hinge), boneInverses.concat(bind.invert())), part.bindMatrix.clone());
  return hinge;
}

// Sibling joints in the retinue track are in world axes. Rotate each shin back under
// the thigh, retaining both lengths, then rest on the knees and the tips of the boots.
function tuck([hip, knee, foot], side, t) {
  const a = world(hip);
  const b = world(knee);
  const c = world(foot);
  function segment(bone, from, to, base, aim) {
    const delta = to.clone().sub(from);
    const bend = new T.Quaternion().setFromUnitVectors(delta.clone().normalize(), aim.normalize());
    const turn = new T.Quaternion().slerp(bend, t);
    place(bone, turn.clone().multiply(turned(bone)), base);
    return base.clone().add(delta.applyQuaternion(turn));
  }
  const point = segment(hip, a, b, a, v(0.58, -1.34, 0.14 * side));
  const ankle = segment(knee, b, c, point, v(-1.2, 0.48, 0.04 * side));
  place(foot, turned(foot).slerp(tilt(-1.48), t), ankle);
}

function kneel(m, cb) {
  const hinge = skirt(m.parts[0]);
  const find = (name) => m.scene.getObjectByName(name);
  const legs = ['R', 'L'].map((side) => ['Thigh', 'Shin', 'Foot'].map((n) => find(n + side)));
  const [root, lap, back, hem] = ['Root', 'Lap', 'TailA', 'TailB'].map(find);
  const run = fitted('R22', m, [root, lap, back, hem, hinge, ...legs.flat()]);
  return (i) => {
    if (i < 45 || i >= 60) return cb(i);
    const t = smooth(i, 44, 50);
    run(
      () => {
        tuck(legs[0], 1, t);
        tuck(legs[1], -1, t);
        place(lap, turned(lap).slerp(tilt(0.42), t));
        hinge.quaternion.copy(tilt(0.63 * t));
        hinge.updateMatrixWorld(true);
        const down = turned(hem);
        place(back, turned(back).slerp(tilt(-0.78), t));
        place(hem, down.slerp(tilt(-1.046), t));
        const dy = 1.91 - world(find('Hips')).y;
        const offset = world(root);
        offset.y += dy * t;
        place(root, turned(root), offset);
      },
      cb,
      i,
    );
  };
}
// Follow the cuirass on the guard's high cloak. A fold can lag behind a turn,
// but it cannot swing through the shin when he plants a foot behind him.
export function cloak(id, m, cb) {
  if (id === 'R25') return cb;
  if (id === 'R22') return kneel(m, cb);
  const [chest, back, hem, hips, left, right] = ['Chest', 'TailA', 'TailB', 'Hips', 'FootL', 'FootR'].map((s) =>
    m.scene.getObjectByName(s),
  );
  const run = fitted(id, m, [back, hem]);
  const backBy = (a, x) => a.multiply(tilt(-x));
  return (i) =>
    run(
      () => {
        const falling = turned(hem);
        const direct = turned(chest);
        const axis = new T.Vector3(1, 0, 0).applyQuaternion(direct);
        const lean = Math.max(0, Math.asin(axis.y));
        const trailing = world(hips).x - Math.min(world(left).x, world(right).x);
        const stride = smooth(trailing, 1.21, 1.95);
        const follows = turned(back).slerp(direct, 0.88);
        place(back, backBy(follows, 0.032 + 1.25 * lean + 0.1 * stride));
        place(hem, backBy(falling.slerp(direct, 0.21), 0.04 + 1.14 * lean + 0.13 * stride));
      },
      cb,
      i,
    );
}
