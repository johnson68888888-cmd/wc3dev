// Fit long guns in the aimed rest pose, then return them to the local space of their original sockets.
// Each stock ends at the shoulder pocket. The sights, barrel mouth and working edge of the bow stay put.
import * as T from 'three';
import { sample } from '../../../experiments/godot-siege/baker.mjs';

const v = (...a) => new T.Vector3(...a);
const mat = () => new T.Matrix4();
const q = () => new T.Quaternion();

function transform(part, joint) {
  const s = part.skeleton;
  s.update();
  const bone = mat().fromArray(s.boneMatrices, joint * 16);
  return part.matrixWorld.clone().multiply(part.bindMatrixInverse).multiply(bone).multiply(part.bindMatrix);
}

function stock(item, rifle) {
  const { position, normal } = item.attributes;
  const end = rifle ? 0.364 : 0.31;
  const slope = rifle ? 0.612 : 0.637;
  const set = rifle ? -0.12 : 0.016;
  const rise = rifle ? -0.15 : 0.056;
  const p = v();
  const n = v();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    if (p.z >= end) continue;
    const d = end - p.z;
    p.z += d * slope;
    p.x -= set * Math.min(0.22, d);
    p.y += rise * d;
    n.fromBufferAttribute(normal, i);
    n.z = (n.z - (d < 0.22 ? set * n.x : 0) + rise * n.y) / (1 - slope);
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
    position.setXYZ(i, p.x, p.y, p.z);
  }
}

function barrel(item) {
  const mouth = v(-0.095, 1.565, 0.642);
  const matrix = mat()
    .makeTranslation(mouth)
    .multiply(mat().makeRotationX(-0.238))
    .multiply(mat().makeTranslation(mouth.clone().negate()));
  item.applyMatrix4(matrix);
  const { position, normal } = item.attributes;
  const n = v();
  // The breech extends below the grips. Keep the iron cap clear of both knees at the top of the stride.
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    if (y >= 0.954) continue;
    const d = 0.954 - y;
    position.setY(i, y + 0.285 * d);
    position.setZ(i, position.getZ(i) + 0.459 * d);
    n.fromBufferAttribute(normal, i);
    n.y = (n.y + 0.459 * n.z) / 0.715;
    n.normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

// The bottle hangs below the palm by the neck. Turn it away from the belt pouch.
function flask(item) {
  const base = v(-0.314, 0.935, 0.018);
  const target = v(-0.351, 0.88, 0.04);
  const axis = v(0.365, 0.29, -0.882).normalize();
  const upright = q().setFromUnitVectors(axis, v(-0.49, -0.82, 0.3).normalize());
  item.applyMatrix4(
    mat()
      .makeTranslation(target)
      .multiply(mat().makeRotationFromQuaternion(upright))
      .multiply(mat().makeTranslation(base.negate())),
  );
}

export function fitGrip(m, part, g, id, joint) {
  if (!['rifle', 'crossbow', 'cannon', 'flask'].includes(id)) return;
  let at;
  sample(m, ['Idle'], 2, (i) => {
    if (!i) at = transform(part, joint);
  });
  g.applyMatrix4(at);
  if (id === 'flask') flask(g);
  else if (id === 'cannon') barrel(g);
  else stock(g, id === 'rifle');
  g.applyMatrix4(at.invert());
}
