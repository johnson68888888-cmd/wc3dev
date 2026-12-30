// Check actual triangle contacts in pose tests. Alpha-tested leaves supply a UV predicate.
import { mkdtempDisposableSync, readFileSync as read } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import * as T from 'three';
import { destination, emit, geom } from '../../../experiments/godot-siege/baker.mjs';
import { dominant } from './bind.mjs';
import { swing } from './swings.mjs';
import { tailor } from './tailor.mjs';

const ray = new T.Ray();
const hit = new T.Vector3();
function crosses(a, b, accept) {
  for (const [i, point] of a.p.entries()) {
    ray.origin.copy(point);
    ray.direction.subVectors(a.p[(i + 1) % 3], point);
    const length = ray.direction.length();
    ray.direction.normalize();
    if (!ray.intersectTriangle(...b.p, false, hit) || point.distanceTo(hit) > length + 1e-5) continue;
    if (!accept || (accept(a, hit) && accept(b, hit))) return true;
  }
  return false;
}

export function touch(a, b, accept) {
  return a.some((x) => b.some((y) => x.box.intersectsBox(y.box) && (crosses(x, y, accept) || crosses(y, x, accept))));
}

function jointName(part, i) {
  const { skinIndex, skinWeight } = part.geometry.attributes;
  const slot = dominant(skinWeight, i);
  return part.skeleton.bones[skinIndex.getComponent(i, slot)].name;
}

// Mirror the bare wrist or upper-body channel in swings.gdshaderinc on the exported mesh.
function turnAt(key, g) {
  const lane = g.gloves.items.indexOf(key);
  if (lane < 0 || !g.swings.length) throw Error('Missing body turn for ' + key);
  const buf = inflateSync(Buffer.from(g.gloves.weights, 'base64'));
  const weights = new Float32Array(buf.buffer, buf.byteOffset, 4 * g.n);
  const v = () => new T.Vector3();
  const rotation = (angle) => new T.Quaternion().setFromAxisAngle(angle.clone().normalize(), angle.length());
  return (frame, t) => {
    const row = g.swings.find(([i]) => i === frame);
    if (!row || !t) return;
    const a = v().fromArray(row, 1);
    const b = v().fromArray(row, 4);
    const bend = v().fromArray(row, 10);
    const shift = v().fromArray(row, 13);
    const arc = v().fromArray(row, 7);
    const back = rotation(arc).invert();
    const move = rotation(arc.addScaledVector(bend, 4 * (1 - t)).multiplyScalar(t));
    const anchor = a.clone().lerp(b, t);
    return (i, start, end) => {
      const w = weights[4 * i + lane];
      const carry = weights[4 * i + 2 + lane];
      const p = start.clone().lerp(end, t);
      if (w) {
        const local = start.sub(a).lerp(end.sub(b).applyQuaternion(back), t);
        p.lerp(local.applyQuaternion(move).add(anchor), w);
      }
      return p.addScaledVector(shift, 4 * t * (1 - t) * carry);
    };
  };
}

// Exclude joints shared by two groups. Restrict the narrow phase to their overlapping boxes.
function poseGroups(part, ids, faces, g, vat, classify, turn) {
  const groups = ids.map((i) => classify(jointName(part, i)));
  const byName = {};
  const vertices = new Set();
  for (let i = 0; i < faces.length; i += 3) {
    const tag = groups[faces[i]];
    if (!tag || groups[faces[i + 1]] !== tag || groups[faces[i + 2]] !== tag) continue;
    const tri = Array.from(faces.subarray(i, i + 3));
    for (const id of tri) vertices.add(id);
    byName[tag] ??= [];
    byName[tag].push(tri);
  }
  const stride = 4 * g.rows * g.width;
  const sample = (i, index) => {
    const at = i * 4 + index * stride;
    const value = (k) => T.DataUtils.fromHalfFloat(vat[at + k]);
    return new T.Vector3(value(0), value(1), value(2));
  };
  return (at) => {
    const points = [];
    const update = turn?.(Math.floor(at), at % 1);
    for (const i of vertices) {
      const a = sample(i, Math.floor(at));
      const b = sample(i, Math.ceil(at));
      points[i] = update ? update(i, a, b) : a.lerp(b, at % 1);
    }
    return Object.fromEntries(
      Object.entries(byName).map(([key, tris]) => [
        key,
        tris.map((ids) => {
          const p = ids.map((i) => points[i]);
          return { p, box: new T.Box3().setFromPoints(p) };
        }),
      ]),
    );
  };
}

export function overlap(a, b) {
  const inside = (x, y) => {
    const bounds = y.reduce((box, face) => box.union(face.box), new T.Box3());
    return x.filter((face) => bounds.intersectsBox(face.box));
  };
  return touch(inside(a, b), inside(b, a));
}

// Use the exported index order and the same cloth pass as the packed actor.
export function bakedPose(key, part, faces, n, play, classify, rig) {
  const folder = mkdtempDisposableSync(join(tmpdir(), 'bastion-pose-'));
  const previous = destination(folder.path + '/');
  const saved = geom[key];
  try {
    const ids = rig ? swing(rig, key, part, faces, n, play) : emit(key, part, faces, n, play);
    const g = geom[key];
    const file = (suffix) => read(join(folder.path, key + suffix));
    const mesh = file('.meshbin');
    const data = file('.vat');
    const vat = new Uint16Array(data.buffer, data.byteOffset, data.length / 2);
    const ix = new Uint32Array(mesh.buffer, mesh.byteOffset + 32 * g.n, g.index);
    tailor(g, ix, vat);
    return poseGroups(part, ids, ix, g, vat, classify, rig && turnAt(key, g));
  } finally {
    if (saved) geom[key] = saved;
    else delete geom[key];
    destination(previous);
    folder.remove();
  }
}
