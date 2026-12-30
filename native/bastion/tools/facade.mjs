// The near barracks keeps the buttresses and merlons on the original Tripo UV islands.
// The far index run uses its own vertices from the approved distant shape, with unchanged cost.
import { readFileSync as read, writeFileSync as write } from 'node:fs';

const detail = 'art/buildings/barracks/detail/facade.lod';

// WAL1 holds a little-endian count for the vertices and both index runs, then a works mesh.
// Positions, normals, tangent frames, UVs and baked shade occupy thirteen floats per point.
export function facade() {
  const source = read(detail);
  const n = source.readUInt32LE(4);
  const near = source.readUInt32LE(8);
  const far = source.readUInt32LE(12);
  const bytes = source.subarray(16);
  if (source.toString('ascii', 0, 4) !== 'WAL1' || bytes.length !== 4 * (n * 13 + near + far))
    throw Error('Unexpected barracks vertex or index count');
  const pos = new Float32Array(bytes.buffer, bytes.byteOffset, n * 3);
  const indices = new Uint32Array(bytes.buffer, bytes.byteOffset + n * 52, near + far);
  const top = indices.subarray(0, near).reduce((y, i) => Math.max(y, pos[i * 3 + 1]), 0);
  return { n, near, far, top, bytes };
}

export function barracks(dst) {
  const path = dst + 'works.json';
  const table = JSON.parse(read(path));
  const row = table.barracks.find((r) => r.paint === 'barracks');
  const { bytes, ...sizes } = facade();
  const name = dst + row.mesh + '.bin';
  if (Object.entries(sizes).every(([k, v]) => row[k] === v) && bytes.equals(read(name))) return;
  Object.assign(row, sizes);
  write(name, bytes);
  write(path, JSON.stringify(table));
}
