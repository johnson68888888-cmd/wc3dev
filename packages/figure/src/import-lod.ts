// Lighter copies of a dense (imported) figure for shadow casting and distant crowds: meshoptimizer simplification,
// then only the vertices still used are kept (every attribute, so it poses and blends like the full mesh).
import { MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three/webgpu';

/** Keeps the vertices `idx` uses, in first-use order, copying every attribute. */
function compact(geo: THREE.BufferGeometry, idx: Uint32Array): THREE.BufferGeometry {
  const remap = new Int32Array(geo.getAttribute('position').count).fill(-1);
  const order: number[] = [];
  const out = new Uint32Array(idx.length);
  for (let k = 0; k < idx.length; k++) {
    const v = idx[k];
    if (remap[v] < 0) remap[v] = order.push(v) - 1;
    out[k] = remap[v];
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes)) {
    const src = a as THREE.BufferAttribute;
    const arr = new (src.array.constructor as Float32ArrayConstructor)(order.length * src.itemSize);
    for (let i = 0; i < order.length; i++) {
      for (let c = 0; c < src.itemSize; c++) arr[i * src.itemSize + c] = src.array[order[i] * src.itemSize + c];
    }
    g.setAttribute(name, new THREE.BufferAttribute(arr, src.itemSize));
  }
  g.setIndex(new THREE.BufferAttribute(out, 1));
  return g;
}

/**
 * About `ratio` of the triangles (0..1) of an indexed figure. Seams (uv / part splits) would stop a careful
 * simplification, so this is the sloppy one: fine for shadow proxies and figures a few pixels tall.
 */
export async function simplifyFigure(geo: THREE.BufferGeometry, ratio: number): Promise<THREE.BufferGeometry> {
  await MeshoptSimplifier.ready;
  const pos = Float32Array.from(geo.getAttribute('position').array);
  const index = geo.index
    ? Uint32Array.from(geo.index.array)
    : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
  const target = Math.max(3, Math.floor((index.length * ratio) / 3) * 3);
  const [idx] = MeshoptSimplifier.simplifySloppy(index, pos, 3, null, target, 1);
  return compact(geo, idx);
}
