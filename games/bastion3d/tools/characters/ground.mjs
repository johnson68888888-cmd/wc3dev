// Solve support height against the skinned sole vertices before serializing each frame.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three/webgpu';

function worldMatrices(bones, frame) {
  const world = new Map();
  for (const [name, bone] of bones) {
    const [x = 0, y = 0, z = 0, order = 'YXZ', move = [0, 0, 0]] = frame[name] ?? [];
    const at = new Vector3(...bone.getTranslation()).add(new Vector3(...move));
    const q = new Quaternion().setFromEuler(new Euler(x, y, z, order));
    const mat = new Matrix4().makeRotationFromQuaternion(q).setPosition(at);
    const parent = world.get(bone.getParentNode());
    if (parent) mat.premultiply(parent);
    world.set(bone, mat);
  }
  return [...world.values()];
}
export function support(data, bones, inv, prim) {
  const joints = prim.getAttribute('JOINTS_0').getArray();
  const weights = prim.getAttribute('WEIGHTS_0').getArray();
  const soles = [];
  for (const [i, part] of data._PART.entries()) {
    const y = data.POSITION[3 * i + 1];
    if (y < 0.14 && (part === 4 || part === 5)) soles.push(i);
  }
  if (!soles.length) throw Error('Missing feet');
  const bind = Array.from(bones, (_, i) => new Matrix4().fromArray(inv, i * 16));
  return (frame) => {
    const rows = worldMatrices(bones, frame).map((m, i) => m.multiply(bind[i]).elements);
    let low = Number.POSITIVE_INFINITY;
    for (const i of soles) {
      const [x, y, z] = data.POSITION.slice(3 * i, 3 * i + 3);
      let level = 0;
      for (let j = i * 4; j < i * 4 + 4; j++) {
        const e = rows[joints[j]];
        level += ((e[1] * x + e[5] * y + e[9] * z + e[13]) * weights[j]) / 65535;
      }
      low = Math.min(level, low);
    }
    frame.Pelvis[4][1] += frame.Root[4][1] - low;
    return frame;
  };
}
