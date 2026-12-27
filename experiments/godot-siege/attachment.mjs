// Extract the same four real finger segments the bone emperor uses in the current client.
import * as T from 'three';

const joints = ['FR20', 'FR21', 'FR22', 'FR23'];
export function finger(body, k) {
  const { bones } = body.skeleton;
  const locate = (j) => new T.Vector3().setFromMatrixPosition(bones.find((b) => b.name === joints[j]).matrixWorld);
  const { skinIndex: ids, skinWeight: w, uv } = body.geometry.attributes;
  const owner = Array.from({ length: ids.count }, (_, i) => {
    let best = 0;
    for (let j = 1; j < 4; j++) if (w.getComponent(i, j) > w.getComponent(i, best)) best = j;
    return bones[ids.getComponent(i, best)].name;
  });
  const start = locate(k);
  const ix = body.geometry.index.array;
  const indices = [];
  const pos = [];
  const uvs = [];
  const map = new Map();
  let tip = start;
  for (let i = 0; i < ix.length; i += 3) {
    const tri = ix.subarray(i, i + 3);
    if (tri.some((q) => owner[q] !== joints[k])) continue;
    for (const q of tri) {
      if (!map.has(q)) {
        const v = body.getVertexPosition(q, new T.Vector3()).applyMatrix4(body.matrixWorld);
        if (v.distanceTo(start) > tip.distanceTo(start)) tip = v;
        pos.push(...v.toArray());
        uvs.push(uv.getX(q), uv.getY(q));
        map.set(q, map.size);
      }
      indices.push(map.get(q));
    }
  }
  const end = k === 3 ? tip : locate(k + 1);
  const axis = end.clone().sub(start);
  const length = axis.length();
  axis.normalize();
  const norm = new T.Vector3(1, 0.35, 0.35);
  norm.addScaledVector(axis, -norm.dot(axis)).normalize();
  const turn = new T.Matrix4().makeBasis(axis.clone().cross(norm), axis, norm).invert();
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.translate(-start.x, -start.y, -start.z)
    .applyMatrix4(turn)
    .scale(1 / length, 1 / length, 1 / length);
  g.computeVertexNormals();
  return new T.Mesh(g);
}
