// Leave the cutting edge, the original thumb and the blade socket in place. The cap
// on the back of the shaft swept through the elbow in the middle of the swing.
import * as T from 'three';

const v = (...a) => new T.Vector3(...a);
const ease = T.MathUtils.smoothstep;

// Keep the iron end cap and the entire blade. Round off the raised binding between the fingers.
export function binding(part, mount) {
  const { position, normal } = part.geometry.attributes;
  const up = v(...mount.axis).normalize();
  const to = new T.Matrix4()
    .makeTranslation(...mount.offset)
    .scale(v().setScalar(mount.scale))
    .multiply(part.matrixWorld);
  const home = to.clone().invert();
  const p = v();
  const touched = [];
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(to);
    const h = p.dot(up);
    if (h > 0.115) continue;
    const taper = 1 - ease(Math.abs(h), 0.057, 0.115);
    const side = p.clone().addScaledVector(up, -h);
    p.addScaledVector(
      side,
      taper * (Math.min(0.69, 0.0156 / side.length()) - 1) - 0.28 * (1 - taper) * ease(-h, 0.065, 0.12),
    );
    if (h < -0.045) p.addScaledVector(up, 0.48 * (-0.045 - h));
    p.applyMatrix4(home);
    position.setXYZ(i, p.x, p.y, p.z);
    touched.push(i);
  }
  part.geometry.deleteAttribute('normal');
  part.geometry.computeVertexNormals();
  const local = part.geometry.attributes.normal;
  for (const i of touched) if (p.fromBufferAttribute(local, i).lengthSq() > 0.9) normal.setXYZ(i, p.x, p.y, p.z);
  part.geometry.setAttribute('normal', normal);
}
