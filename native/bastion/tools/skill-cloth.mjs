// Bake the loose coat independently of the shins. The ordinary army model and its atlas stay untouched.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { DataUtils, MathUtils, Quaternion, Vector3 } from 'three';
import { foldNormal } from '../../../experiments/godot-siege/baker.mjs';

const { smoothstep: smooth } = MathUtils;
const { fromHalfFloat: unpack, toHalfFloat: pack } = DataUtils;
const xAxis = new Vector3(1, 0, 0);
const waist = 0.84;

// Limit the connectivity walk to the open part of the garment. Weld paint seams at the same point.
function skirt(points, triangles) {
  const parent = points.map((_, i) => i);
  function root(index) {
    let i = index;
    while (i !== parent[i]) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  }
  function link(a, b) {
    if (points[a].y < waist && points[b].y < waist) parent[root(a)] = root(b);
  }
  const weld = new Map();
  for (const [i, p] of points.entries()) {
    const key = p
      .toArray()
      .map((v) => Math.round(v * 1e4))
      .join(',');
    if (weld.has(key)) link(i, weld.get(key));
    else weld.set(key, i);
  }
  for (let i = 0; i < triangles.length; i += 3) {
    for (let j = 0; j < 3; j++) link(triangles[i + j], triangles[i + ((j + 1) % 3)]);
  }
  const back = points.reduce((best, p, i) => (p.y < waist && p.z < points[best].z ? i : best), 0);
  const panel = points.map((_, i) => root(i) === root(back));
  const n = panel.filter(Boolean).length;
  if (n < 1800 || n > 3900 || points.some((p, i) => panel[i] && p.y < 0.14))
    throw Error('Check the blademaster coat seam before baking a changed rig.');
  return panel;
}

function wind(p, origin, pose) {
  const { t, running, lift } = pose;
  const free = 1 - smooth(p.y, 0.31, waist);
  const wave = t * 11.31 + p.x * 8.74 + free * 2.61;
  const side = smooth(Math.abs(p.x), 0.19, 0.43);
  const drag = running * (0.526 + 0.184 * side) + lift * (0.53 + 0.11 * side);
  const angle = (drag + 0.087 * Math.sin(wave) * running) * (0.47 + free * 0.53);
  const v = p.clone().sub(origin).applyAxisAngle(xAxis, angle);
  v.x += free * (0.036 * Math.sin(wave * 0.73) + Math.sign(p.x) * 0.037) * running;
  v.z -= free * 0.041 * Math.sin(wave * 1.71) * running;
  v.applyQuaternion(pose.turn);
  return v.add(pose.hip);
}

// Limit edge stretch. Duplicate vertices on paint seams share one position but retain separate normals.
function constraints(cloth, triangles, points) {
  const ids = new Map();
  const tie = [];
  for (const i of cloth) {
    const key = points[i]
      .toArray()
      .map((x) => Math.round(x * 1e4))
      .join(',');
    if (!ids.has(key)) ids.set(key, i);
    tie[i] = ids.get(key);
  }
  const edges = [];
  const visited = new Set();
  const mass = (i) => 1 - smooth(points[i].y, 0.53, waist - 0.014);
  for (const face of triangles) {
    for (let i = 0; i < 3; i++) {
      const a = tie[face[i]];
      const b = tie[face[(i + 1) % 3]];
      const key = Math.min(a, b) * points.length + Math.max(a, b);
      if (a === b || visited.has(key) || mass(a) + mass(b) < 0.003) continue;
      visited.add(key);
      const share = mass(a) / (mass(a) + mass(b));
      edges.push({ a, b, share, max: 1.09 * points[a].distanceTo(points[b]) + 0.001 });
    }
  }
  return { tie, edges };
}

function relax(posed, edges) {
  const delta = new Vector3();
  for (let step = 0; step < 7; step++) {
    for (const { a, b, share, max } of edges) {
      delta.subVectors(posed[b], posed[a]);
      const r2 = delta.lengthSq();
      if (r2 <= max * max) continue;
      delta.multiplyScalar(0.94 * (1 - max / Math.sqrt(r2)));
      posed[a].addScaledVector(delta, share);
      posed[b].addScaledVector(delta, share - 1);
    }
  }
}

function frameCloth(patch, pose, frame, width, data) {
  const { points, origin, cloth, triangles, edges, tie } = patch;
  const offset = frame * width * 4;
  const at = (i) => offset + i * 4;
  const posed = [];
  const normals = [];
  const v = new Vector3();
  for (const i of cloth) {
    const address = at(i);
    v.set(unpack(data[address]), unpack(data[address + 1]), unpack(data[address + 2]));
    const amount = 1 - smooth(points[i].y, 0.67, waist);
    const p = wind(points[i], origin, pose).lerp(v, 1 - amount);
    posed[i] = p;
    normals[i] = new Vector3();
  }
  relax(posed, edges);
  for (const i of cloth) {
    const p = posed[tie[i]];
    const address = at(i);
    posed[i] = p;
    data[address] = pack(p.x);
    data[address + 1] = pack(p.y);
    data[address + 2] = pack(p.z);
  }
  const side = new Vector3();
  for (const [i, j, k] of triangles) {
    const n = v.subVectors(posed[j], posed[i]).cross(side.subVectors(posed[k], posed[i]));
    normals[i].add(n);
    normals[j].add(n);
    normals[k].add(n);
  }
  for (const i of cloth) {
    const n = normals[i];
    if (points[i].y < 0.8 && n.lengthSq() > 1e-18) data[at(i) + 3] = foldNormal(n.normalize());
  }
}

// Keep the baker's first-use vertex order and the model's original (pre-Godot) winding for the normals.
export function coat(part, pelvis) {
  const order = new Map();
  const indices = Array.from(part.geometry.index.array, (id) => {
    if (!order.has(id)) order.set(id, order.size);
    return order.get(id);
  });
  const points = Array.from(order.keys(), (id) => part.localToWorld(part.getVertexPosition(id, new Vector3())));
  const panel = skirt(points, indices);
  const cloth = Array.from(order.values()).filter((i) => panel[i]);
  const triangles = [];
  for (let i = 0; i < indices.length; i += 3) {
    const face = indices.slice(i, i + 3);
    if (face.every((j) => panel[j])) triangles.push(face);
  }
  const bounds = constraints(cloth, triangles, points);
  const origin = pelvis.getWorldPosition(new Vector3());
  const bind = pelvis.getWorldQuaternion(new Quaternion()).invert();
  const frames = [];
  return {
    pose(t, running, lift) {
      const hip = pelvis.getWorldPosition(new Vector3());
      const turn = pelvis.getWorldQuaternion(new Quaternion()).multiply(bind);
      frames.push({ t, hip, turn, running, lift });
    },
    finish(file, shape) {
      if (points.length !== shape.n || frames.length !== shape.poses) throw Error('Unexpected motion atlas size.');
      const bytes = read(file);
      const data = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2);
      const patch = { points, origin, cloth, triangles, ...bounds };
      for (const [i, p] of frames.entries()) frameCloth(patch, p, i, shape.width * shape.rows, data);
      write(file, bytes);
      frames.length = 0;
    },
  };
}
