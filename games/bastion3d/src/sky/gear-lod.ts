// Additional moving pieces, indexed in the shared file produced by tools/sky/gear.mjs.
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as T from 'three/webgpu';
import gearFile from '../assets/sky/gear.lod?url';
import { coarseIndex } from '../caldera/canyon-lod.ts';
import { decodeLod } from '../render/figure-lod.ts';
import { lodFile } from '../render/gltf.ts';

const extra = new WeakMap<T.BufferGeometry, T.BufferAttribute>();
export const machineIndex = (geo: T.BufferGeometry): T.BufferAttribute | undefined =>
  coarseIndex(geo) ?? extra.get(geo);
let pending: Promise<Map<string, T.BufferAttribute>> | undefined;

/** Each piece has a unique pair of vertex and index counts within its own model. */
export async function readGears(bytes: ArrayBuffer): Promise<Map<string, T.BufferAttribute>> {
  await MeshoptDecoder.ready;
  const header = new DataView(bytes);
  const parts = new Map<string, T.BufferAttribute>();
  const read = new TextDecoder();
  for (let offset = 0; offset < bytes.byteLength; ) {
    const id = read.decode(new Uint8Array(bytes, offset, 3));
    const vertices = header.getUint32(offset + 4, true);
    const count = header.getUint32(offset + 8, true);
    const length = header.getUint32(offset + 12, true);
    offset += 16;
    const data = new Uint8Array(bytes, offset, length);
    parts.set(`${id}/${vertices}/${count}`, decodeLod(data, vertices));
    offset += length;
  }
  return parts;
}

export function gears(): Promise<Map<string, T.BufferAttribute>> {
  pending ??= lodFile(gearFile).then(readGears);
  return pending;
}

export function installGears(root: T.Object3D, id: string, parts: Map<string, T.BufferAttribute>): void {
  root.traverse((m) => {
    if (!(m instanceof T.Mesh) || !m.layers.isEnabled(0)) return;
    const geo = m.geometry;
    const index = parts.get(`${id}/${geo.attributes.position.count}/${geo.index?.count}`);
    if (index) extra.set(geo, index);
  });
}
