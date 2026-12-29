// Retain the verdict blade's painted bevel and UV seams on the smaller shadow and distance mesh.
import { readFileSync as read, writeFileSync as write } from 'node:fs';
import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three';
import { destination, emit, fine, geom } from '../../../experiments/godot-siege/baker.mjs';

const out = 'native/bastion/out/data/';
const original = JSON.parse(read(`${out}geometry.json`));
destination(out);
const pieces = {};

function save(key, part, idx) {
  emit(key, part, idx, 0);
  pieces[key] = geom[key];
}

function reduced(key, limit) {
  const { n, index } = original[key];
  const bytes = read(`${out}${key}.meshbin`);
  const values = new Float32Array(bytes.buffer, bytes.byteOffset, n * 8);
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

reduced('verdictBlade', 690);
write(`${out}flight-parts.json`, JSON.stringify(pieces));
