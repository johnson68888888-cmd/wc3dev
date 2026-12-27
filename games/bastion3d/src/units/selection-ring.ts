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

/** At strategic distance the ring is a few pixels wide. Preserve the alternating gaps in the deputy's dashes. */
export function distantRing(dashed = false): THREE.BufferAttribute {
  const { segments, distant } = UNIT_VIEW.ring;
  const step = segments / distant;
  const stride = dashed ? 2 : 1;
  const count = distant / stride;
  const indices = new Uint16Array(count * 6);
  for (let k = 0; k < count; k++) {
    const a = k * stride * step;
    const b = a + segments + 1;
    indices.set([a, b, a + step, b, b + step, a + step], k * 6);
  }
  return new THREE.BufferAttribute(indices, 1);
}
