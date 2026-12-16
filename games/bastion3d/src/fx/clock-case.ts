// The visible edge of the clock is a real bevelled rim. Twelve separate arcs meet at raised hour markers.
import { TAU } from '@wc3dev/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type BufferGeometry, OctahedronGeometry, TorusGeometry } from 'three/webgpu';

export function bronzeHours(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const pitch = TAU / 12;
  for (let i = 0; i < 12; i++) {
    const a = i * pitch;
    const major = i % 3 === 0;
    const rim = new TorusGeometry(0.738, 0.034, 8, 10, pitch - 0.104).scale(1, 1, 1.76).rotateZ(a + 0.052);
    parts.push(rim.toNonIndexed());
    const mark = new OctahedronGeometry(1)
      .scale(major ? 0.187 : 0.116, major ? 0.059 : 0.041, major ? 0.105 : 0.072)
      .translate(major ? 0.811 : 0.775, 0, 0)
      .rotateZ(a);
    parts.push(mark);
    rim.dispose();
  }
  const mesh = mergeGeometries(parts);
  mesh.computeVertexNormals();
  return mesh;
}
