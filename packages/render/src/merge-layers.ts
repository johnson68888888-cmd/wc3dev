// Folds the parts of a model that share one layered material into a single part (one draw call per model).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import type { ModelPart } from './model-instances.ts';

/**
 * Parts whose material has a layer in `layers` become one part drawn with `mat`, each vertex tagged with its part's
 * layer in the float attribute `name` (the material picks its surface by it); other parts pass through, in order.
 */
export function mergeLayers(
  parts: readonly ModelPart[],
  layers: ReadonlyMap<THREE.Material, number>,
  mat: THREE.Material,
  name: string,
): ModelPart[] {
  const tagged: THREE.BufferGeometry[] = [];
  const rest: ModelPart[] = [];
  for (const p of parts) {
    const layer = layers.get(p.mat);
    if (layer === undefined) {
      rest.push(p);
      continue;
    }
    const g = p.geo.clone();
    const n = g.getAttribute('position').count;
    g.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array(n).fill(layer), 1));
    tagged.push(g);
  }
  if (tagged.length === 0) return rest;
  const geo = mergeGeometries(tagged);
  if (!geo) throw new Error('mergeLayers: parts have different attributes');
  return [{ geo, mat }, ...rest];
}
