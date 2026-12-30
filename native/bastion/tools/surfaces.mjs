// Retain the authored world frame when substituting seam-preserving reductions. A gate, bolt or
// banner is still driven by the same hinge, rope or cloth coordinates in the gameplay data.
import { existsSync, readFileSync as read } from 'node:fs';
import * as T from 'three';
import { parse } from '../../../experiments/godot-siege/baker.mjs';
import { visibility } from './prop-shade.mjs';
import { reduce } from './siege-forms.mjs';

export function surface(url, second = false) {
  let [folder, key] = url.replace('../dev/', '').split('/');
  if (folder === 'buildings' && (key === 'tuft' || key === 'cache')) folder = 'terrain';
  if (folder === 'canyon' || folder === 'thornwood') {
    folder = ['sites', 'terrain', 'props'].find((tag) => existsSync(`art/${tag}/${key}/detail/surface.glb`));
    if (!folder) return;
  }
  const file = `art/${folder}/${key}/detail/surface${second ? '-1' : ''}.glb`;
  if (existsSync(file)) return file;
}

// Expand *before* transforming. Writing metres through a normalized integer attribute clips them.
export function expanded(g) {
  for (const [key, attr] of Object.entries(g.attributes)) {
    if (attr.array instanceof Float32Array && !attr.isInterleavedBufferAttribute) continue;
    const n = attr.itemSize;
    const data = Float32Array.from({ length: attr.count * n }, (_, i) => attr.getComponent(Math.floor(i / n), i % n));
    g.setAttribute(key, new T.BufferAttribute(data, n));
  }
  return g;
}

export function tangentFrame(g) {
  g.computeTangents();
  const normal = new T.Vector3();
  const axis = new T.Vector3();
  const a = g.attributes.tangent;
  for (let i = 0; i < a.count; i++) {
    axis.fromBufferAttribute(a, i);
    if (axis.lengthSq() > 0.9) continue;
    // Collapsed texels at a chart tip still need a tangent orthogonal to the normal.
    normal.fromBufferAttribute(g.attributes.normal, i).normalize();
    if (Math.abs(normal.y) < 0.95) axis.set(0, 1, 0);
    else axis.set(1, 0, 0);
    axis.cross(normal).normalize();
    a.setXYZW(i, axis.x, axis.y, axis.z, 1);
  }
  return g;
}

export async function replaceSurface(url, part, index = 0) {
  // The packed vault lists its turning lock first. The source lists its masonry first.
  const file = surface(url, url === 'tide/B4' ? index === 0 : index !== 0);
  if (!file) return false;
  const [replacement] = (await parse(read(file))).parts;
  const g = expanded(replacement.geometry);
  g.applyMatrix4(part.matrixWorld.clone().invert().multiply(replacement.matrixWorld));
  if (part.geometry.attributes.color) {
    const shade = visibility(g, g.index.array).map((ao) => 0.45 + 0.55 * ao);
    g.setAttribute('color', new T.BufferAttribute(shade, 1));
  }
  part.geometry = tangentFrame(g);
  return true;
}

// Use the old *budget*, never its vertex numbers. Tiny islands can leave the strict reduction much
// denser than requested. A distant silhouette may give up seams where they cover less than a pixel.
export function distant(g, budget) {
  const keep = reduce(g, budget, g.index.array, 0.8, true);
  return keep.length <= budget * 3.9 ? keep : reduce(g, budget, g.index.array, 0.55);
}
