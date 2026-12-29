// Reuse the wyrm's skinned wing, and keep the original UV seams on distant swords and raven feathers.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three';
import { destination, emit, fine, geom, getModel } from '../../../experiments/godot-siege/baker.mjs';

const out = 'native/bastion/out/data/';
const original = JSON.parse(read(`${out}geometry.json`));
destination(out);
const pieces = {};

function save(key, part, idx) {
  emit(key, part, idx, 0);
  pieces[key] = geom[key];
}

async function membrane() {
  const {
    parts: [part],
  } = await getModel('models/frost-wyrm');
  const { attributes: a, index } = part.geometry;
  const onWing = part.skeleton.bones.map((bone) => /^(Wing|Elbow|Wrist|Ray)L/.test(bone.name));
  const weights = new Float32Array(a.position.count);
  for (let i = 0; i < weights.length; i++)
    for (let j = 0; j < 4; j++)
      if (onWing[a.skinIndex.getComponent(i, j)]) weights[i] += a.skinWeight.getComponent(i, j);
  const kept = [];
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = index.array.subarray(i, i + 3);
    if (weights[a] + weights[b] + weights[c] > 1.38) kept.push(a, b, c);
  }
  save('flight-membrane', part, Uint32Array.from(kept));
}

// Pick actual feather vertices around the outer contour, distributed across every level of detail.
function tips(p) {
  const indices = Array.from({ length: 49 }, (_, i) => {
    const y = 0.304 - 0.928 * ((i * 0.618034) % 1);
    let best = Number.NEGATIVE_INFINITY;
    let at = 0;
    for (let j = 0; j < p.length; j += 3) {
      const score = p[j] - 41 * (p[j + 1] - y) ** 2;
      if (score > best) {
        best = score;
        at = j;
      }
    }
    return Array.from(p.subarray(at, at + 3));
  });
  write(`${out}flight-quills.json`, JSON.stringify(indices));
}

function reduced(key, limit) {
  const { n, index } = original[key];
  const bytes = read(`${out}${key}.meshbin`);
  const values = new Float32Array(bytes.buffer, bytes.byteOffset, n * 8);
  if (key === 'ravenWing') tips(values.subarray(0, n * 3));
  const mesh = new BufferGeometry();
  function attr(name, start, size) {
    mesh.setAttribute(name, new Float32BufferAttribute(values.subarray(start * n, (start + size) * n), size));
  }
  attr('position', 0, 3);
  attr('normal', 3, 3);
  attr('uv', 6, 2);
  const indices = new Uint32Array(bytes.buffer, bytes.byteOffset + n * 32, index);
  // The original bake flipped the winding for Godot. emit will do so once again.
  for (let i = 0; i < index; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
  mesh.setIndex(Array.from(indices));
  const part = new Mesh(mesh);
  save(`flight-${key}`, part, fine(part, limit));
}

await membrane();
reduced('ravenWing', 6500);
reduced('verdictBlade', 690);
write(`${out}flight-parts.json`, JSON.stringify(pieces));
