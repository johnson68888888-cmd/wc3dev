// Models cut at a per-instance height: their own parts below it, one merged shell above it (e.g. construction sites).
import { attribute, positionWorld } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { type ModelPart, mergeParts } from './model-geo.ts';

/** Which side of the cut a material keeps. */
export type CutSide = 'below' | 'above';

const cuts = new WeakMap<THREE.Material, Map<string, THREE.NodeMaterial>>();
/** Deprecated accessor that three r187's `NodeMaterial.copy` reads (and warns on) for physical materials. */
const DEPRECATED = 'iridescenceThicknessRange';

/** `mat.clone()` without the deprecation warning: an own undefined value hides the accessor while copying. Drop it
 *  once three removes the accessor. */
function cloneMat(mat: THREE.NodeMaterial): THREE.NodeMaterial {
  if (!(DEPRECATED in mat)) return mat.clone();
  Object.defineProperty(mat, DEPRECATED, { value: undefined, configurable: true });
  try {
    return mat.clone();
  } finally {
    Reflect.deleteProperty(mat, DEPRECATED);
  }
}

/** One mask graph per (attr, side): materials that share their graph then share the cut program too. */
const masks = new Map<string, THREE.Node<'bool'>>();
function mask(attr: string, side: CutSide): THREE.Node<'bool'> {
  const key = `${attr}:${side}`;
  let keep = masks.get(key);
  if (!keep) {
    const cut = attribute<'float'>(attr, 'float');
    keep = side === 'below' ? positionWorld.y.lessThanEqual(cut) : positionWorld.y.greaterThan(cut);
    masks.set(key, keep);
  }
  return keep;
}

/**
 * `mat` keeping only fragments below (or above) the world height in the per-instance float attribute `attr`
 * (`ModelInstances` `floats`). One copy per (material, attr, side): models sharing a material share its program.
 */
export function cutMat(mat: THREE.Material, attr: string, side: CutSide): THREE.NodeMaterial {
  if (!(mat instanceof THREE.NodeMaterial) || mat.maskNode)
    throw new Error(`cutMat: ${mat.type} is masked or not a node material`);
  let bySide = cuts.get(mat);
  if (!bySide) {
    bySide = new Map();
    cuts.set(mat, bySide);
  }
  const key = `${attr}:${side}`;
  let m = bySide.get(key);
  if (!m) {
    m = cloneMat(mat);
    m.maskNode = mask(attr, side);
    bySide.set(key, m);
  }
  return m;
}

/**
 * A model drawn up to a per-instance cut height `attr`: its parts kept below the cut, plus `shell` drawing the whole
 * model above it (one part: all parts merged, position and normal only). Instance it with `{ floats: [attr] }`.
 */
export function cutModel(parts: readonly ModelPart[], shell: THREE.Material, attr: string): ModelPart[] {
  const out: ModelPart[] = parts.map((p) => ({ geo: p.geo, mat: cutMat(p.mat, attr, 'below') }));
  out.push({ geo: mergeParts(parts, ['position', 'normal']), mat: cutMat(shell, attr, 'above') });
  return out;
}
