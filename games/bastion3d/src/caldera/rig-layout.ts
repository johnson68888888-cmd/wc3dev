// Stores a field creature's mesh the way the hero rigs are stored (heroes/hero-glb-view.ts): the vertex layout and the
// side that casts shadow are part of a pipeline, so both kinds then share the depth and shadow pipelines.
import * as T from 'three/webgpu';

function coarseNormals(geo: T.BufferGeometry): void {
  const n = geo.getAttribute('normal');
  if (!n || n.array instanceof Int8Array) return;
  const out = new Int8Array(n.count * 4);
  for (let i = 0; i < n.count; i++) for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(n.getComponent(i, k) * 127);
  geo.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(out, 4), 3, 0, true));
}

/** Gives the skinned meshes under `root` the heroes' normals (8 bits an axis) and two-sided shadow. */
export function heroLayout(root: T.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    coarseNormals(o.geometry);
    for (const m of [o.material].flat()) m.shadowSide = T.DoubleSide;
  });
}
