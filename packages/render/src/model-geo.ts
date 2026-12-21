// Geometry of instanced models: merged stand-ins (shadow proxy, cut shell) and views adding per-instance attributes.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';

export interface ModelPart {
  readonly geo: THREE.BufferGeometry;
  readonly mat: THREE.Material;
  /** Optional simplified triangles for the merged shadow caster. */
  readonly shadow?: THREE.BufferGeometry;
  /** Single-part caster with its own vertex inputs and deformation, kept out of the position-only merge. */
  readonly shadowMaterial?: THREE.Material;
}
/** A part as drawn: visible parts on the default layer, the shadow proxy on `layer`. */
export interface DrawPart extends ModelPart {
  readonly castShadow?: boolean;
  readonly layer?: number;
}

const proxyMats = new Map<THREE.Side, THREE.Material>();
/** Plain material for shadow proxies: their geometry is position only, which the parts' materials may not accept. */
function proxyMat(side: THREE.Side): THREE.Material {
  let m = proxyMats.get(side);
  if (!m) {
    m = new THREE.MeshBasicNodeMaterial({ side });
    proxyMats.set(side, m);
  }
  return m;
}

/** All parts' geometry in one, keeping only the attributes `names` (each part must have them). */
export function mergeParts(parts: readonly ModelPart[], names: readonly string[]): THREE.BufferGeometry {
  const geo = mergeGeometries(
    parts.map((p) => {
      const out = new THREE.BufferGeometry();
      for (const n of names) out.setAttribute(n, p.geo.getAttribute(n));
      const index = p.geo.getIndex();
      if (index) out.setIndex(index);
      return out;
    }),
  );
  if (!geo) throw new Error(`mergeParts: parts could not be merged on ${names.join(', ')}`);
  return geo;
}

/** With `layer`: the parts without shadows plus one shadow-casting proxy merging them all. */
export function drawParts(parts: readonly ModelPart[], layer: number | undefined, castShadow: boolean): DrawPart[] {
  if (layer === undefined) return [...parts];
  const out: DrawPart[] = parts.map((p) => ({ ...p, castShadow: false }));
  if (!castShadow || parts.length === 0) return out;
  const part = parts[0];
  if (parts.length === 1 && part.shadowMaterial) {
    out.push({ geo: part.shadow ?? part.geo, mat: part.shadowMaterial, castShadow: true, layer });
    return out;
  }
  // position only: the depth pass of opaque, undeformed materials reads nothing else
  const casters = parts.map((p) => ({ geo: p.shadow ?? p.geo, mat: p.mat }));
  out.push({ geo: mergeParts(casters, ['position']), mat: proxyMat(parts[0].mat.side), castShadow: true, layer });
  return out;
}

/**
 * `geo` plus the attributes `extra` (name → attribute), sharing every buffer: `geo` itself stays as it is for its
 * other users. Never dispose the view: the renderer would free the shared buffers with it.
 */
export function withAttributes(
  geo: THREE.BufferGeometry,
  extra: readonly (readonly [string, THREE.BufferAttribute])[],
): THREE.BufferGeometry {
  if (extra.length === 0) return geo;
  const out = new THREE.BufferGeometry();
  for (const [n, a] of Object.entries(geo.attributes)) out.setAttribute(n, a);
  for (const [n, a] of extra) out.setAttribute(n, a);
  out.setIndex(geo.getIndex());
  for (const g of geo.groups) out.addGroup(g.start, g.count, g.materialIndex);
  out.boundingBox = geo.boundingBox;
  out.boundingSphere = geo.boundingSphere;
  return out;
}
