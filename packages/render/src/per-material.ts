// Node graphs shared by many materials: each draw reads its own values, so three generates their shader only once.
import type * as THREE from 'three/webgpu';

type Uniform = THREE.Node & { value: unknown };

/** The material an object is drawn with; also right in the shadow pass, which draws with three's own material. */
function drawn(frame: THREE.NodeFrame): THREE.Material {
  return (frame.object as THREE.Mesh).material as THREE.Material;
}

/**
 * Makes `node` (a `uniform()` or `texture()`) read its value from the material being drawn. Build the graph once with
 * it and give the same nodes to every material of the kind: three keys shaders by node identity, so a graph per
 * material generates the same shader again for each (10-30 ms). The first value sets the type, so textures of one
 * kind share their format, colour space and filters. One material per mesh.
 */
export function perMaterial<N extends Uniform, M extends THREE.Material = THREE.Material>(
  node: N,
  read: (material: M) => N['value'],
): N {
  // equal textures in the first material must not merge into one binding: the next material's may differ
  if ('isTextureNode' in node) (node as unknown as THREE.TextureNode).mergeable = false;
  return node.onObjectUpdate((frame) => read(drawn(frame) as M)) as N;
}

const SLOTS = [
  'positionNode',
  'normalNode',
  'colorNode',
  'roughnessNode',
  'metalnessNode',
  'emissiveNode',
  'maskNode',
] as const;

/** Gives `to` the node graph of `from`. */
export function shareGraph(from: THREE.MeshStandardNodeMaterial, to: THREE.MeshStandardNodeMaterial): void {
  for (const slot of SLOTS) Object.assign(to, { [slot]: from[slot] });
}
