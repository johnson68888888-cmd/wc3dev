// Selection geometry is shared by every instance. For AI rings leave every other sector empty.
import * as THREE from 'three/webgpu';
import { UNIT_VIEW } from '../data/view-units.ts';

export function selectionRing(dashed: boolean): THREE.RingGeometry {
  const r = UNIT_VIEW.ring;
  const geo = new THREE.RingGeometry(r.inner, r.outer, r.segments).rotateX(-Math.PI / 2);
  const index = geo.index;
  if (dashed && index) {
    const triangles: number[] = [];
    for (let i = 0; i < index.count; i += 12) for (let j = 0; j < 6; j++) triangles.push(index.getX(i + j));
    geo.setIndex(triangles);
  }
  return geo;
}
