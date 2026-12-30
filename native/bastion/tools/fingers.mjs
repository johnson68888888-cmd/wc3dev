// The staff stays independent. Knit a closed grip into the original skinned surface at bake time.
// Radius at the grip, knuckle spacing, axial offset and slant of the fingers.
import * as T from 'three';
import { dominant } from './bind.mjs';
import { casting } from './gesture.mjs';
import { patch } from './gloves.mjs';
import { hand, unfurl } from './palm.mjs';

const grips = {
  'visitor-HB': [26.55, 24.8, 4, 0.117],
  'visitor-arc-F1': [59, 49, 56, -0.05],
  'visitor-QE': [46, 56, 7, 0.18],
  'visitor-PB': [26, 26, -9, 0.12],
  'visitor-arc-E01S': [55, 42, -48, 0.17],
  'visitor-arc-E02R': [51, 39, -6, -0.088],
  'visitor-arc-U01': [37, 32, -6, -0.025],
  'visitor-arc-U02': [34, 29, -11, 0.13],
  'visitor-arc-U03': [29, 30, -14, 0.24],
  'visitor-arc-U04': [26, 23, -6, 0.074],
};

const v = (a) => new T.Vector3().fromArray(a);
function fitting(socket, skeleton, bindMatrix, key) {
  if (socket.bone !== 'HandR') throw Error('Changed staff grip');
  const [radius, step, offset, tilt] = grips[key];
  const [palm, skin, nail] = [0, 1, 2].map((i) => patch(key, i));
  const { bones, boneInverses } = skeleton;
  const which = bones.findIndex((b) => b.name === socket.bone);
  const along = v(socket.along).normalize();
  const back = v(socket.strike).cross(along).normalize();
  const space = new T.Matrix4().makeBasis(along, back, along.clone().cross(back));
  space.setPosition(...socket.at);
  const wrist = new T.Vector3().applyMatrix4(space.clone().invert()).multiplyScalar(1000);
  const skinToHand = boneInverses[which].clone().multiply(bindMatrix);
  const world = skinToHand.invert().multiply(space).scale(new T.Vector3().setScalar(0.001));
  const digits = bones.map((bone) => {
    for (let b = bone; b; b = b.parent) if (b === bones[which]) return true;
    return false;
  });
  const front = bones.indexOf(bones[which].parent);
  return {
    flare: key === 'visitor-arc-F1',
    front,
    radius,
    step,
    offset,
    tilt,
    skin,
    palm,
    nail,
    wrist,
    which,
    digits,
    world,
  };
}

// Ease the original wrist into the heel of the palm. Keep the old cuff, vambrace, their texture
// coordinates and forearm weights. Drop the old digits rather than layering a second fist over them.
function cuff(g, faces, { world, digits, which, wrist, radius, step, offset }) {
  const { position: pos, skinIndex: index, skinWeight: weights } = g.attributes;
  const handSpace = world.clone().invert();
  const drop = new Uint8Array(pos.count);
  const p = new T.Vector3();
  const middle = radius ? new T.Vector3(offset, radius + 0.49 * step, 0) : new T.Vector3();
  for (let j = 0; j < pos.count; j++) {
    let weight = 0;
    for (let i = 0; i < 4; i++) if (digits[index.getComponent(j, i)]) weight += weights.getComponent(j, i);
    if (weight < 0.002) continue;
    p.fromBufferAttribute(pos, j).applyMatrix4(handSpace);
    const t = 1 - p.z / wrist.z;
    const amount = Math.max(T.MathUtils.smoothstep(weight, 0.14, 0.66), T.MathUtils.smoothstep(t, 0.13, 0.56));
    if (amount === 0) continue;
    const target = wrist.clone().lerp(middle, T.MathUtils.clamp(t * 0.72, 0, 0.78));
    p.lerp(target, amount * 0.94).applyMatrix4(world);
    pos.setXYZ(j, p.x, p.y, p.z);
    if (amount < 0.85) continue;
    index.setXYZW(j, which, 0, 0, 0);
    weights.setXYZW(j, 1, 0, 0, 0);
    if (amount > 0.99) drop[j] = 1;
  }
  return keepSleeve(faces, drop);
}

function keepSleeve(faces, drop) {
  const remain = [];
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i];
    const b = faces[i + 1];
    const c = faces[i + 2];
    if (!drop[a] || !drop[b] || !drop[c]) remain.push(a, b, c);
  }
  return remain;
}

// Share the last part of a loose sleeve between forearm and wrist. The wrist bends at the heel
// of the hand, but the corner of a rigid cuff would swing through the staff or a ferrule.
function flex(g, { flare, world, wrist, which, front, step, radius }) {
  const { position: pos, skinIndex: index, skinWeight: weight } = g.attributes;
  const mat = world.clone().invert();
  const p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const slot = dominant(weight, i);
    if (index.getComponent(i, slot) !== front) continue;
    p.fromBufferAttribute(pos, i).applyMatrix4(mat);
    const f = p.distanceTo(wrist) / step;
    const span = flare ? 1.36 : 1;
    const reach = 1 - T.MathUtils.smoothstep(f / span, 3.6, 6.6);
    const edge = T.MathUtils.smoothstep((p.z - wrist.z) / step, -2.25, 0.36);
    const follow = 0.81 * reach * edge;
    if (follow < 0.002) continue;
    const pull = 1 - T.MathUtils.smoothstep(Math.hypot(p.y, p.z) - radius, 0.85 * step, 3.8 * step);
    p.z -= step * 0.53 * span * pull * reach * edge;
    p.applyMatrix4(world);
    pos.setXYZ(i, p.x, p.y, p.z);
    index.setXYZW(i, front, which, 0, 0);
    weight.setXYZW(i, 1 - follow, follow, 0, 0);
  }
}

function append(g, name, rows) {
  const attr = g.attributes[name];
  const n = attr.itemSize;
  const Kind = name === 'skinIndex' ? Uint16Array : Float32Array;
  const values = new Kind(n * attr.count + rows.length);
  for (let i = 0; i < attr.count; i++) for (let j = 0; j < n; j++) values[i * n + j] = attr.getComponent(i, j);
  values.set(rows, attr.count * n);
  g.setAttribute(name, new T.BufferAttribute(values, n));
}
// The arcane bow has an oval grip and the fire staff has a raised spiral. Measure the actual surface
// along each knuckle, in the weapon's local frame, before skinning. Leave a fraction of a millimetre
// for the chords of the surrounding triangles and for half-float storage in the pose texture.
function contact(item, points, { radius, step }) {
  const { position } = item.geometry.attributes;
  const at = item.geometry.index.array;
  const verts = Array.from({ length: position.count }, (_, i) =>
    item.localToWorld(new T.Vector3().fromBufferAttribute(position, i)).multiplyScalar(1000),
  );
  const ray = new T.Ray();
  const hit = new T.Vector3();
  const local = [];
  for (let i = 0; i < at.length; i += 3) {
    const a = verts[at[i]];
    const b = verts[at[i + 1]];
    const c = verts[at[i + 2]];
    const low = Math.min(a.y, b.y, c.y);
    const high = Math.max(a.y, b.y, c.y);
    if (low <= 210 && high >= -210) local.push({ a, b, c, low, high });
  }
  for (const p of points) {
    const r = Math.hypot(p.y, p.z);
    const w = 1 - T.MathUtils.smoothstep(r - radius, 0.12 * step, 1.25 * step);
    if (!w) continue;
    ray.origin.set(0, p.x, 0);
    ray.direction.set(-p.y, 0, p.z).normalize();
    let limit = 0;
    for (const { a, b, c, low, high } of local)
      if (low <= p.x && p.x <= high && ray.intersectTriangle(a, b, c, false, hit))
        limit = Math.max(limit, Math.hypot(hit.x, hit.z));
    if (!limit) continue;
    const radial = Math.max(limit + 0.55, r + (limit - radius) * w);
    p.y *= radial / r;
    p.z *= radial / r;
  }
}

export function sew(g, { points, faces, uv, joints }, fit) {
  const base = g.attributes.position.count;
  const fresh = new T.BufferGeometry().setFromPoints(points).setIndex(faces);
  fresh.computeVertexNormals();
  fresh.applyMatrix4(fit.world);
  append(g, 'position', fresh.attributes.position.array);
  append(g, 'normal', fresh.attributes.normal.array);
  append(g, 'uv', uv);
  const rows = points.map((_, i) => joints?.[i] ?? [fit.which, 0, 0]);
  append(
    g,
    'skinIndex',
    rows.flatMap(([a, b]) => [a, b, 0, 0]),
  );
  append(
    g,
    'skinWeight',
    rows.flatMap(([, , w]) => [1 - w, w, 0, 0]),
  );
  return faces.map((i) => i + base);
}

export function fingers(key, part, triangles, held) {
  if (!grips[key]) return triangles;
  const { mount, weapon } = held;
  const fit = fitting(mount, part.skeleton, part.bindMatrix, key);
  const g = part.geometry;
  const left = casting(key, part);
  let remain = cuff(g, triangles, fit);
  if (left) remain = cuff(g, remain, left.fit);
  flex(g, fit);
  if (key === 'visitor-HB') fit.release = true;
  const right = hand(fit);
  if (fit.release) held.open = unfurl(part, g.attributes.position.count, fit);
  else contact(weapon, right.points, fit);
  if (left) remain.push(...sew(g, left.mesh, left.fit));
  remain.push(...sew(g, right, fit));
  g.deleteAttribute('tangent');
  const result = Uint32Array.from(remain);
  g.setIndex(new T.BufferAttribute(result, 1));
  return result;
}
