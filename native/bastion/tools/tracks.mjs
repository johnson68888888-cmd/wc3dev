// Share a column only when all four half floats match at every pose, including alternate clips.
import assert from 'node:assert/strict';

const TEXEL = 8;
const MAX_WIDTH = 4096;

function words(bytes) {
  return new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
}

function equal(a, b, step, data) {
  for (let i = a * 2, j = b * 2; i < data.length; i += step, j += step)
    if (data[i] !== data[j] || data[i + 1] !== data[j + 1]) return false;
  return true;
}

function tracks(raw, spec) {
  const { n, width, rows } = spec;
  const first = new BigUint64Array(raw.buffer, raw.byteOffset, n);
  const data = words(raw);
  const ids = new Float32Array(n);
  const head = new Map();
  const next = [];
  const columns = [];
  for (let i = 0; i < n; i++) {
    const key = first[i];
    let slot = head.get(key);
    while (slot !== undefined && !equal(i, columns[slot], width * rows * 2, data)) slot = next[slot];
    if (slot === undefined) {
      slot = columns.length;
      columns.push(i);
      next.push(head.get(key));
      head.set(key, slot);
    }
    ids[i] = slot;
  }
  return { ids, columns };
}

export function pack(raw, spec) {
  const { columns, ids } = tracks(raw, spec);
  const rows = Math.ceil(columns.length / MAX_WIDTH);
  const width = Math.ceil(columns.length / rows);
  const bytes = width * rows * TEXEL * spec.poses;
  if (bytes + ids.byteLength >= raw.length) return null;
  const vat = Buffer.alloc(bytes);
  const input = words(raw);
  const output = words(vat);
  for (let pose = 0; pose < spec.poses; pose++) {
    const base = pose * spec.width * spec.rows * 2;
    const start = pose * width * rows * 2;
    for (let j = 0; j < columns.length; j++) {
      const i = base + columns[j] * 2;
      output[start + j * 2] = input[i];
      output[start + j * 2 + 1] = input[i + 1];
    }
  }
  return { vat, index: Buffer.from(ids.buffer), layout: { width, rows, count: columns.length } };
}

// Bit identity at both ends proves identity at every interpolation time, even across a blend or reverse playback.
export function compare(spec, old, file) {
  const { width, rows, poses, n, index } = spec;
  assert.equal(old.vat.length, width * rows * poses * TEXEL);
  assert.equal(old.mesh.length, n * 32 + index * 4);
  assert.ok(file.mesh.subarray(0, old.mesh.length).equals(old.mesh), 'Mesh changed');
  const { mesh, vat, layout } = file;
  if (!layout) {
    assert.equal(mesh.length, old.mesh.length);
    assert.ok(vat.equals(old.vat), 'Raw VAT changed');
    return;
  }
  assert.equal(mesh.length, old.mesh.length + n * 4);
  const ids = new Float32Array(mesh.buffer, mesh.byteOffset + old.mesh.length, n);
  const step = layout.width * layout.rows;
  assert.equal(vat.length, step * poses * TEXEL);
  assert.ok(layout.count <= step && layout.width <= MAX_WIDTH && layout.rows * poses <= 16384);
  for (const id of ids) assert.ok(Number.isInteger(id) && id >= 0 && id < layout.count);
  const src = words(old.vat);
  const dst = words(vat);
  for (let frame = 0; frame < poses; frame++) {
    for (let v = 0; v < n; v++) {
      const a = (frame * width * rows + v) * 2;
      const id = ids[v];
      const y = Math.floor(id / layout.width) + frame * layout.rows;
      const b = (y * layout.width + (id % layout.width)) * 2;
      if (src[a] !== dst[b] || src[a + 1] !== dst[b + 1]) throw Error(`Mismatch at frame ${frame}, vertex ${v}`);
    }
  }
}
