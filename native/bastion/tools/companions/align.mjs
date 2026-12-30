// Orient the delivered mesh to +Z forward, Y up. Pivot-independent coordinates use the longest extent as one metre.
import { Euler, Matrix4, Vector3 } from 'three';
import { req } from '../../../../games/bastion3d/tools/characters/deps.mjs';

const { compactPrimitive } = req('@gltf-transform/functions');
const yaw = {
  thunderer: 0,
  rhino: 0,
  dragon: 0,
  elephant: 0,
  kun: 0,
  panther: -0.4,
  fox: -1.075,
  charger: 0,
};
const pitch = { swallow: 1.23, crane: -0.52 };
const roll = { kun: 0.127 };
function freeSoles(p) {
  const a = p.getAttribute('POSITION');
  const min = a.getMin([]);

  // The original has a flat film beneath the soles, joining all four legs.
  const ind = p.getIndices().getArray();
  const keep = [];
  const y = (i) => a.getElement(ind[i], [])[1] - min[1];
  for (let i = 0; i < ind.length; i += 3) {
    const [x, , z] = a.getElement(ind[i], []);
    const foot = (z > 0.049 && z < 0.178) || (z < -0.15 && z > -0.337);
    if (Math.min(y(i), y(i + 1), y(i + 2)) > (foot && Math.abs(x) < 0.15 ? 0.0115 : 0.034))
      keep.push(...ind.subarray(i, i + 3));
  }
  p.getIndices().setArray(new Uint32Array(keep));
  compactPrimitive(p);
}

export function align(key, p) {
  if (key === 'elephant') freeSoles(p);
  const rot = new Matrix4().makeRotationFromEuler(
    new Euler(pitch[key] ?? 0, yaw[key] ?? -Math.PI / 2, roll[key] ?? 0, 'ZXY'),
  );
  const pos = p.getAttribute('POSITION');
  const norm = p.getAttribute('NORMAL');
  const v = new Vector3();
  for (const attr of [pos, norm]) {
    const data = attr.getArray();
    for (let k = 0; k < data.length; k += 3) v.fromArray(data, k).applyMatrix4(rot).toArray(data, k);
  }
  const lo = pos.getMin([]);
  const hi = pos.getMax([]);
  const scale = Math.max(...hi.map((z, j) => z - lo[j]));
  const data = pos.getArray();
  const centre = new Vector3((lo[0] + hi[0]) * 0.5, lo[1], (lo[2] + hi[2]) * 0.5);
  for (let i = 0; i < data.length; i += 3) v.fromArray(data, i).sub(centre).divideScalar(scale).toArray(data, i);
  if (p.getAttribute('TANGENT')) p.setAttribute('TANGENT', null);
}
