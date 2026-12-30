// Loose gear keeps the pose at release, pitches over its long edge and transfers its weight to the ground.
// Each entry gives its release frame, axis times angle in radians, drift and rise in body heights, and fall time
// in samples. Fitted against the surface of the weapon and the swept volume of its falling owner.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { foldNormal } from '../../../experiments/godot-siege/baker.mjs';
import { normalAt } from './tailor.mjs';

export const drops = JSON.parse(read('native/bastion/data/bake/drops.json'));
const v = (...xyz) => new T.Vector3(...xyz);
const half = T.DataUtils.toHalfFloat;
const values = Float32Array.from({ length: 65536 }, (_, i) => T.DataUtils.fromHalfFloat(i));
const vertex = (vat, i, p) => p.set(values[vat[i]], values[vat[i + 1]], values[vat[i + 2]]);

function loose({ g, corners, uv }, merged) {
  if (!merged) return Uint32Array.from({ length: g.n }, (_, i) => 4 * i);
  // The soldier carries a single atlas, with a loose tool above the shield in the right column.
  const ids = new Set();
  for (let i = 0; i < corners.length; i += 3) {
    const side = corners.subarray(i, i + 3);
    if (side.every((j) => uv[2 * j] >= 2 / 3 - 1e-6 && uv[2 * j + 1] <= 0.50001)) for (const j of side) ids.add(j * 4);
  }
  if (!ids.size) throw Error('Missing held tool');
  return Uint32Array.from(ids);
}

function turnTool(item, ids, release, frame, center, spin, spot, height) {
  const { vat, stride } = item;
  const start = release * stride;
  const at = frame * stride;
  const p = v();
  let base = Number.POSITIVE_INFINITY;
  for (const i of ids) {
    vertex(vat, start + i, p)
      .sub(center)
      .applyQuaternion(spin);
    base = Math.min(base, p.y);
  }
  const floor = -base + height * 0.0015;
  spot.y = Math.max(spot.y, floor);
  for (const i of ids) {
    vertex(vat, start + i, p)
      .sub(center)
      .applyQuaternion(spin)
      .add(spot);
    vat[at + i] = half(p.x);
    vat[at + i + 1] = half(p.y);
    vat[at + i + 2] = half(p.z);
    vat[at + i + 3] = foldNormal(normalAt(vat[start + i + 3], p).applyQuaternion(spin));
  }
}

export function land(item, plan, height, owner) {
  const { part, release, turn, shift, rise, span } = plan;
  const ids = loose(item, part === 'main');
  const axis = v(...turn);
  const angle = axis.length();
  axis.normalize();
  const p = v();
  const center = v();
  for (const i of ids) center.add(vertex(item.vat, release * item.stride + i, p));
  center.divideScalar(ids.length);
  const rotation = new T.Quaternion();
  for (let frame = release + 1; frame <= 59; frame++) {
    const elapsed = frame - release;
    const t = Math.min(1, elapsed / span);
    rotation.setFromAxisAngle(axis, angle * t * (1.48 - 0.48 * t));
    const spot = v(shift[0], 0, shift[1])
      .multiplyScalar(height * t * (1.56 - 0.56 * t))
      .add(center);
    spot.y += height * elapsed * (rise - 0.015 * elapsed);
    turnTool(item, ids, release, frame, center, rotation, spot, height);
    // A crystal still glowing after the fall belongs to the staff.
    for (const [i, name] of (owner.sockets ?? []).entries()) {
      if (!['staff', 'limb0', 'limb1', 'nock'].includes(name)) continue;
      const at = owner.anchors[release][i];
      owner.anchors[frame][i] = v(...at)
        .sub(center)
        .applyQuaternion(rotation)
        .add(spot)
        .toArray();
    }
  }
}
