// A body that has fallen lies on its trunk: limbs that meet the ground bend away from it and never prop it up.
import { Quaternion, Vector3 } from 'three';

/** The named bones with everything they carry, parents first. */
function limbs(bones, names) {
  const own = new Set();
  bones.forEach(({ name, parent }, i) => {
    if (names.includes(name) || own.has(parent)) own.add(i);
  });
  return own;
}
const UP = new Vector3(0, 1, 0);

/** `names`: the bones the limbs start from. `free` cloth is left alone. `clear` lifts every limb out of the ground. */
export function limp(body, names, free, touch) {
  const { bones, position, joints } = body;
  const own = limbs(bones, names);
  // fingers keep their curl and are lifted with the hand: turned one by one they would flip
  const digit = /^(Thumb|Index|Mid|Ring|Pinky)/;
  const carrier = (i) => (digit.test(bones[i].name) ? carrier(bones[i].parent) : i);
  const skin = new Map([...own].filter((i) => !free.has(i) && carrier(i) === i).map((i) => [i, []]));
  for (let v = 0; v < position.length / 3; v += 3) {
    const j = joints[v * 4];
    const at = new Vector3().fromArray(position, v * 3).sub(bones[j].head);
    if (own.has(j)) skin.get(carrier(j))?.push({ j, at });
  }
  const p = new Vector3();
  /** The lowest point a bone carries, seen from its joint. */
  const deepest = (pose, i, points) => {
    const low = new Vector3(0, Number.POSITIVE_INFINITY, 0);
    for (const { j, at } of points)
      if (p.copy(at).applyQuaternion(pose.Q[j]).add(pose.P[j]).sub(pose.P[i]).y < low.y) low.copy(p);
    return low;
  };
  const clear = (pose) => {
    for (const [i, points] of skin) {
      for (let round = 0; round < 4 && points.length; round++) {
        const low = deepest(pose, i, points);
        const sunk = touch - low.y - pose.P[i].y;
        if (sunk <= 0) break;
        const reach = low.length();
        const to = Math.asin(Math.min(0.98, (low.y + sunk) / reach)) - Math.asin(low.y / reach);
        const axis = low.setY(0).normalize().cross(UP);
        const up = new Quaternion().setFromAxisAngle(axis, to);
        pose.face(bones[i].name, up.multiply(pose.Q[i]));
      }
    }
  };
  return { own, clear };
}
