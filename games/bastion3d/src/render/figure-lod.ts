// Coarse index buffers (tools/characters/crowd-indices.mjs) for distant crowds and shadow casters.
import { Crowd } from '@wc3dev/figure';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as THREE from 'three/webgpu';
import formationFile from '../assets/models/formations.lod?url';
import { CROWD_LOD } from '../data/view.ts';
import { SOLDIER_LOOK } from '../data/view-units.ts';
import { lodFile } from './gltf.ts';

/** Decodes one `.lod` file: a little-endian index count, then a meshopt-encoded triangle list; 32-bit indices for a
 *  mesh of more than 65536 `vertices`. */
export async function loadLod(url: string, vertices = 0): Promise<THREE.BufferAttribute> {
  await MeshoptDecoder.ready;
  return decodeLod(new Uint8Array(await lodFile(url)), vertices);
}

/** A view over a single record or a standalone file, after MeshoptDecoder.ready. */
export function decodeLod(bytes: Uint8Array, vertices = 0): THREE.BufferAttribute {
  const count = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true);
  const index = vertices > 0x10000 ? new Uint32Array(count) : new Uint16Array(count);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), count, index.BYTES_PER_ELEMENT, bytes.subarray(4));
  return new THREE.BufferAttribute(index, 1);
}

// One request for every formation. Each record stores its name length (u8), data length
// (little-endian u16), UTF-8 name and the same index buffer as an individual .lod file.
export function splitFormations(bytes: Uint8Array): Map<string, Uint8Array> {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const records = new Map<string, Uint8Array>();
  const decoder = new TextDecoder();
  for (let p = 0; p < bytes.length; ) {
    const start = p + 3 + data.getUint8(p);
    const end = start + data.getUint16(p + 1, true);
    const key = decoder.decode(bytes.subarray(p + 3, start));
    if (!key || records.has(key) || end > bytes.length || end < start + 4) throw Error('Bad formation index');
    records.set(key, bytes.subarray(start, end));
    p = end;
  }
  return records;
}
let records: Promise<Map<string, Uint8Array>> | undefined;
export async function armyIndex(
  name: string,
  level: 'mass' | 'horizon' | 'prop' | 'hand' | 'shadow',
): Promise<THREE.BufferAttribute> {
  records ??= lodFile(formationFile).then((buffer) => splitFormations(new Uint8Array(buffer)));
  const key = `${name}-${level}`;
  const bytes = (await records).get(key);
  if (!bytes) throw Error(`Missing formation ${key}`);
  await MeshoptDecoder.ready;
  return decodeLod(bytes);
}

export interface FormationIndices {
  fine: THREE.BufferAttribute;
  coarse: THREE.BufferAttribute;
  mass: THREE.BufferAttribute;
  horizon: THREE.BufferAttribute;
  shadow: THREE.BufferAttribute;
}

type Threshold = Readonly<Record<'enter' | 'leave' | 'near' | 'far', number>>;
function inRange(d: Threshold, active: boolean, n: number, distance: number, scale = 1): boolean {
  return n >= (active ? d.leave : d.enter) && distance >= (active ? d.near : d.far) * scale;
}

/** A crowded distant formation can use its shadow triangles. Keep the detailed mesh for close-ups and
 * use different entry and exit thresholds to avoid flicker while the camera moves or fighters leave. */
export function formationIndex(
  crowd: Crowd,
  { fine, coarse, mass, horizon, shadow }: FormationIndices,
  distance: number,
  lod: number,
): void {
  const { formation: f, mass: m } = SOLDIER_LOOK;
  const d = lod <= f.lod ? f.low : f.normal;
  const h = CROWD_LOD.panorama;
  const remote = crowd.geo.index === horizon;
  const dense = remote || crowd.geo.index === mass;
  const low = dense || crowd.geo.index === coarse;
  const many = inRange(m, dense, crowd.n, distance, Math.max(m.min, lod));
  const rank = inRange(d, low, crowd.n, distance) ? coarse : fine;
  const tiny = distance >= (remote ? h.near : h.far) * Math.max(lod, h.min);
  const index = many ? (tiny ? horizon : mass) : rank;
  if (crowd.geo.index === index) return;
  crowd.geo.setIndex(index);
  if (many) crowd.shadowFrom(tiny ? shadow : horizon);
  else if (dense) crowd.shadowFrom(coarse);
}

const SKINNED = ['position', 'normal', 'uv', 'aPart', 'skinIndex', 'skinWeight'];

/** A shadowless twin of an installed crowd that draws the coarse index with the same skin, material and vertices. */
export function distantCrowd(source: Crowd, index: THREE.BufferAttribute): Crowd {
  const material = source.mesh.material;
  if (Array.isArray(material)) throw Error('Expected a single crowd material');
  const far = new Crowd(new THREE.BufferGeometry(), material, source.max, { shadow: false });
  for (const name of SKINNED) far.geo.setAttribute(name, source.geo.getAttribute(name));
  far.geo.setIndex(index);
  return far;
}
