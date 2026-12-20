// Bury the cut ends of the rock face into the upslope terrain without moving the walkable lip.
import { smooth } from '@wc3dev/core';
import { type Box3, type Group, Matrix4, Mesh, Vector3 } from 'three/webgpu';

/** Depth to recess, as a fraction of the shell thickness, for a normalized point across the face. */
export const cliffEndRecess = (across: number): number => 1.2 * smooth(0.57, 1, Math.abs(across));

/** Warps a detached cliff source exactly once; its original bounds still determine fit scale. */
export function recessCliffEnds(root: Group, bounds: Box3): void {
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  const point = new Vector3();
  const inverse = new Matrix4();
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const geo = obj.geometry.clone();
    const pos = geo.getAttribute('position');
    inverse.copy(obj.matrixWorld).invert();
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      const recess = cliffEndRecess((point.z - center.z) / (size.z * 0.5));
      point.x += size.x * recess;
      point.y -= size.y * 0.6 * recess;
      point.applyMatrix4(inverse);
      pos.setXYZ(i, point.x, point.y, point.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    obj.geometry = geo;
  });
}
