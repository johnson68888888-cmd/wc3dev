// Each level reuses all GLB vertex channels. Only triangle indices change with detail.
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as THREE from 'three/webgpu';
import { BUILDING_FX } from '../data/view.ts';

const levels = new Map<THREE.BufferGeometry, readonly [THREE.BufferAttribute, THREE.BufferAttribute]>();

/** The original vertex buffers and bounding volumes cover both index sets. */
export function buildingDetail({ lod }: { lod: number }): void {
  for (const [geo, pair] of levels) geo.setIndex(pair[lod < 0.75 ? 1 : 0]);
}

export function reducedIndices(geo: THREE.BufferGeometry): Uint32Array {
  const low = levels.get(geo)?.[1];
  if (!low) throw Error('Expected an indexed building');
  return low.array as Uint32Array;
}

interface DetailLevels {
  low: Uint32Array;
  shadow: Uint32Array;
}
function decode(data: Uint8Array, count: number) {
  const array = new Uint32Array(count);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(array.buffer), count, 4, data);
  return array;
}
/** Header is three little-endian u32s, then the two meshopt streams in order. */
export function decodeLevels(bytes: ArrayBuffer): DetailLevels {
  const [count, size, shadows] = new Uint32Array(bytes, 0, 3);
  return {
    low: decode(new Uint8Array(bytes, 12, size), count),
    shadow: decode(new Uint8Array(bytes, 12 + size), shadows),
  };
}

// Give both halves of the turret a narrow overlapping skirt. Retain UVs and local coordinates for the sapphire.
function section(geo: THREE.BufferGeometry, indices: Uint32Array, top: boolean) {
  const pos = geo.getAttribute('position');
  const result: number[] = [];
  const y = BUILDING_FX.turret.split;
  for (let i = 0; i < indices.length; i += 3) {
    const a = pos.getY(indices[i]);
    const b = pos.getY(indices[i + 1]);
    const c = pos.getY(indices[i + 2]);
    if (top ? Math.max(a, b, c) > y - 0.03 : Math.min(a, b, c) < y + 0.03)
      result.push(indices[i], indices[i + 1], indices[i + 2]);
  }
  return Uint32Array.from(result);
}

/** Keep an intact model for sites and placement, and independent batches for rotating and fixed parts. */
export function buildingGeometry(
  source: THREE.BufferGeometry,
  lod: DetailLevels,
  top?: boolean,
): { geo: THREE.BufferGeometry; shadow: THREE.BufferGeometry } {
  const geo = top === undefined ? source : source.clone();
  const index = (ids: Uint32Array) => new THREE.BufferAttribute(top === undefined ? ids : section(source, ids, top), 1);
  const high = index(Uint32Array.from(source.getIndex()?.array ?? []));
  const low = index(lod.low);
  const shadow = new THREE.BufferGeometry()
    .setAttribute('position', geo.getAttribute('position'))
    .setIndex(index(lod.shadow));
  if (top !== undefined) {
    const pos = geo.getAttribute('position');
    const y = BUILDING_FX.turret.split;
    for (let i = 0; i < pos.count; i++)
      pos.setY(i, top ? Math.max(pos.getY(i), y - 0.03) : Math.min(pos.getY(i), y + 0.03));
  }
  geo.setIndex(high);
  levels.set(geo, [high, low]);
  return { geo, shadow };
}
