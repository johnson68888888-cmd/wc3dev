// Cracks that split a damaged wall, read from its darkening instance colour. White, or none at all, is whole.
import { abs, instanceColor, positionGeometry as p, sin, smoothstep } from 'three/tsl';
import { type Material, MeshStandardNodeMaterial, type Node } from 'three/webgpu';

export function wornWall(source: Material): Material {
  if (!(source instanceof MeshStandardNodeMaterial) || !source.colorNode) return source;
  const m = source.clone();
  let color = worn.get(source.colorNode);
  if (!color) {
    color = cracked(source.colorNode as Node<'vec3'>);
    worn.set(source.colorNode, color);
  }
  m.colorNode = color;
  return m;
}

/** Kept per base graph: walls sharing it share the cracked one. */
const worn = new WeakMap<Node, Node<'vec3'>>();
export function cracked(base: Node<'vec3'>): Node<'vec3'> {
  // a mesh without an instance colour reads 0
  const wear = instanceColor.r.equal(0).select(0, instanceColor.r.oneMinus().div(0.55));
  const fracture = smoothstep(0.31, 0.37, wear);
  const split = smoothstep(0.61, 0.67, wear);
  const seam = sin(p.y.mul(13))
    .mul(0.052)
    .add(sin(p.y.mul(33)).mul(0.027))
    .add(sin(p.y.mul(78)).mul(0.013));
  const x = p.x.sub(seam).add(0.075);
  const main = abs(x).sub(wear.mul(0.011));
  const fork = abs(x.add(p.y.sub(0.56).mul(0.68))).add(0.003);
  const line = main.min(fork.add(split.oneMinus()));
  const length = smoothstep(0.88, 0.98, p.y.add(wear));
  const shadow = smoothstep(0.003, 0.017, line).oneMinus().mul(length).mul(fracture);
  const edge = smoothstep(0.011, 0.024, line).oneMinus().mul(length).mul(fracture);
  return base.add(edge.mul(0.16)).mul(shadow.mul(0.97).oneMinus());
}
