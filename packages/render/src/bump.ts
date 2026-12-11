// Bump mapping from any scalar height node (screen-space derivatives), for procedural surfaces without textures.
import { abs, cross, dot, normalize, normalView, positionView, sign } from 'three/tsl';
import type { Node } from 'three/webgpu';

/** View-space normal perturbed by `height` (in world units, times `scale`). Use as a material normalNode. */
export function bumpNormal(height: Node<'float'>, scale: Node<'float'> | number): Node<'vec3'> {
  const h = height.mul(scale);
  const dpdx = positionView.dFdx();
  const dpdy = positionView.dFdy();
  const n = normalView;
  const r1 = cross(dpdy, n);
  const r2 = cross(n, dpdx);
  const det = dot(dpdx, r1);
  const g = sign(det).mul(h.dFdx().mul(r1).add(h.dFdy().mul(r2)));
  return normalize(abs(det).mul(n).sub(g));
}

/**
 * Specular anti-aliasing for a bumped normal: how much it turns between neighbouring pixels (the same measure three
 * adds for the geometric normal). Add it to roughness so a fine bump blurs its highlight instead of sparkling.
 */
export function normalVariance(n: Node<'vec3'>): Node<'float'> {
  const d = n.dFdx().abs().max(n.dFdy().abs());
  return d.x.max(d.y).max(d.z);
}
