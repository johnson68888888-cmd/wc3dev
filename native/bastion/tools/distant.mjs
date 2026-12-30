// Two distant silhouettes have a shared unwrap. Each vertex still names a point on the corrected full body.
// Copy those tracks after sewing so a new UV seam cannot tear, including after the weapon leaves the hand.
import { readFileSync as read, statSync, writeFileSync as write } from 'node:fs';

const levels = ['-mass', '-horizon'];
const layers = (key) => (key === 'hammer' ? ['', '-n', '-orm', '-lit'] : ['', '-n', '-orm']);
const source = (key) =>
  key === 'hammer' ? 'art/units/hammer-guard/detail/hammer.lod' : `art/units/${key}/detail/distant.lod`;
const stamp = (file) => statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0;

// LOD1, full vertex count, two indexed meshes with their source IDs and UVs, then length-prefixed WebPs.
export function unroll(key, expected) {
  const b = read(source(key));
  let offset = 0;
  function take(size) {
    const from = offset;
    offset += size;
    if (offset > b.length) throw Error(`Truncated distant model ${key}`);
    return b.subarray(from, offset);
  }
  const word = () => take(4).readUInt32LE(0);
  if (word() !== 0x31444f4c || word() !== expected) throw Error(`Stale distant model ${key}`);
  const meshes = levels.map((suffix) => {
    const n = word();
    const index = word();
    const points = take(n * 4);
    const ids = new Uint32Array(points.buffer, points.byteOffset, n);
    if (ids.some((i) => i >= expected)) throw Error(`Missing track on ${key}${suffix}`);
    return { n, index, ids, suffix, uv: take(n * 8), triangles: take(index * 4) };
  });
  const maps = layers(key).map(() => take(word()));
  if (offset !== b.length) throw Error(`Unexpected distant data on ${key}`);
  return { meshes, maps };
}

function outfit(file, body, full, vat, { n, index, ids, uv, triangles }) {
  const rows = Math.ceil(n / 4096);
  const width = Math.ceil(n / rows);
  const from = body.width * body.rows;
  const to = width * rows;
  const mesh = Buffer.alloc(n * 24);
  const pixels = Buffer.alloc(to * body.poses * 8);
  const large = new BigUint64Array(vat.buffer, vat.byteOffset, vat.length / 8);
  const small = new BigUint64Array(pixels.buffer, pixels.byteOffset, pixels.length / 8);
  for (const [i, j] of ids.entries()) {
    full.copy(mesh, i * 12, j * 12, (j + 1) * 12);
    full.copy(mesh, (i + n) * 12, (j + body.n) * 12, (j + 1 + body.n) * 12);
    for (let a = i, b = j; a < small.length; a += to, b += from) small[a] = large[b];
  }
  write(file + '.meshbin', Buffer.concat([mesh, uv, triangles]));
  write(file + '.vat', pixels);
  const { poses, min, max, lies } = body;
  return { n, index, poses, width, rows, min, max, lies };
}

function fitted(dst, key, table) {
  const at = dst + key;
  const age = Math.max(stamp(at + '.meshbin'), stamp(at + '.vat'), stamp(source(key)), stamp(import.meta.filename));
  const paths = levels.flatMap((suffix) => [at + suffix + '.meshbin', at + suffix + '.vat']);
  paths.push(...layers(key).map((suffix) => at + '-mass' + suffix + '.webp'));
  return (
    table[key + '-mass']?.detail &&
    levels.every((s) => table[key + s]?.cloth) &&
    paths.every((name) => stamp(name) >= age)
  );
}

export function distance(dst, key, table) {
  if (fitted(dst, key, table)) return false;
  const body = table[key];
  const { meshes, maps } = unroll(key, body.n);
  const full = read(dst + key + '.meshbin');
  const vat = read(dst + key + '.vat');
  const cloth = key + '-mass';
  for (const part of meshes) {
    const name = key + part.suffix;
    table[name] = { ...outfit(dst + name, body, full, vat, part), cloth };
  }
  Object.assign(table[cloth], { detail: true, skin: body.skin });
  if (body.glow !== undefined) table[cloth].glow = body.glow;
  for (const [i, suffix] of layers(key).entries()) write(dst + cloth + suffix + '.webp', maps[i]);
  return true;
}
