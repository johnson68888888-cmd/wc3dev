// Meshes of the web game as client/city/forms.gd reads them: both detail levels over one list of vertices.
import { existsSync, readFileSync as read, writeFileSync as write } from 'node:fs';
import * as T from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const point = new T.Vector3();
/** The far level the web game keeps beside a model, if it does. `sized`: its bytes are counted before them. */
export function levels(file, sized = true) {
  if (!existsSync(file)) return;
  const bytes = read(file);
  const count = bytes.readUInt32LE(0);
  const list = sized ? bytes.subarray(12, 12 + bytes.readUInt32LE(4)) : bytes.subarray(4);
  const out = new Uint32Array(count);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(out.buffer), count, 4, list);
  return out;
}
/** Plain arrays of a part in the metres of its model. */
export function flatten(part, place) {
  const { position, normal, tangent, uv, color } = part.geometry.attributes;
  const world = place.clone().multiply(part.matrixWorld);
  const turn = new T.Matrix3().getNormalMatrix(world);
  const along = new T.Matrix3().setFromMatrix4(world);
  const n = position.count;
  const out = { n, at: [], up: [], way: [], uv: [], ao: [], mask: new Array(n).fill(0) };
  for (let i = 0; i < n; i++) {
    out.at.push(point.fromBufferAttribute(position, i).applyMatrix4(world).toArray());
    out.up.push(point.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize().toArray());
    // Some files leave the tangent to whoever draws them.
    out.way.push(
      tangent
        ? [...point.fromBufferAttribute(tangent, i).applyMatrix3(along).normalize().toArray(), tangent.getW(i)]
        : [1, 0, 0, 1],
    );
    out.uv.push([uv.getX(i), uv.getY(i)]);
    out.ao.push(color ? color.getX(i) : 1);
  }
  return out;
}
/** One mesh file, with a weight for every vertex behind its shade. */
export function save(dst, name, g, near, far, pivot = [0, 0, 0]) {
  const ids = new Map();
  const list = [near, far].map((from) => {
    const ix = new Uint32Array(from.length);
    for (let i = 0; i < from.length; i++) {
      if (!ids.has(from[i])) ids.set(from[i], ids.size);
      // The client winds triangles the other way round.
      ix[i + [0, 1, -1][i % 3]] = ids.get(from[i]);
    }
    return ix;
  });
  const order = [...ids.keys()];
  const pack = (rows) => Float32Array.from(order.flatMap((v) => rows[v]));
  const at = g.at.map((p) => p.map((v, k) => v - pivot[k]));
  const parts = [pack(at), pack(g.up), pack(g.way), pack(g.uv), pack(g.ao), pack(g.mask), ...list];
  write(`${dst}${name}.bin`, Buffer.concat(parts.map((a) => Buffer.from(a.buffer))));
  const top = Math.max(...order.map((v) => at[v][1]));
  return { mesh: name, n: ids.size, near: near.length, far: far.length, top, masked: true, pivot };
}
