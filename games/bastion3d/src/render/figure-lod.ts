// Coarse index buffers (tools/characters/crowd-indices.mjs) for distant crowds and shadow casters.
import { Crowd } from '@wc3dev/figure';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as THREE from 'three/webgpu';
import { lodFile } from './gltf.ts';

/** Decodes one `.lod` file: a little-endian index count, then a meshopt-encoded 16-bit triangle list. */
export async function loadLod(url: string): Promise<THREE.BufferAttribute> {
  await MeshoptDecoder.ready;
  const data = await lodFile(url);
  const count = new DataView(data).getUint32(0, true);
  const index = new Uint16Array(count);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), count, 2, new Uint8Array(data, 4));
  return new THREE.BufferAttribute(index, 1);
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
