// The sole of a foot as the mesh has it, so that it stands on the ground and neither sinks nor floats.
import * as T from 'three';

const v = new T.Vector3();
/** How much of a corner of the mesh hangs on the joints `marks`. */
function share({ skinIndex, skinWeight }, i, marks) {
  let held = 0;
  for (let k = 0; k < 4; k++) if (marks.has(skinIndex.getComponent(i, k))) held += skinWeight.getComponent(i, k);
  return held;
}
/**
 * The part of the meshes that belongs to a foot, in the pose in which it stands flat: held by `own`, its joints and the
 * shin, and under the ankle.
 */
export function boot(meshes, own, ankle) {
  const out = [];
  for (const mesh of meshes.filter((one) => one.isSkinnedMesh && one.geometry.attributes.skinIndex)) {
    const { attributes } = mesh.geometry;
    const marks = new Set(mesh.skeleton.bones.flatMap((b, i) => (own.some((o) => o.name === b.name) ? [i] : [])));
    mesh.skeleton.update();
    const low = (i) => mesh.localToWorld(mesh.getVertexPosition(i, v)).y < ankle.y;
    const rows = [...Array(attributes.position.count).keys()].filter(
      (i) => share(attributes, i, marks) >= 0.5 && low(i),
    );
    if (rows.length) out.push([mesh, rows]);
  }
  return out;
}
/** Every point of a foot in the pose that has been written. */
function points(foot) {
  const out = [];
  for (const [mesh, rows] of foot) {
    mesh.skeleton.update();
    for (const i of rows) out.push(mesh.localToWorld(mesh.getVertexPosition(i, v)).clone());
  }
  return out;
}
export const lowest = (foot) => points(foot).reduce((low, p) => Math.min(low, p.y), Number.POSITIVE_INFINITY);
/** How far a sole reaches behind and ahead of its ankle where it stands flat. */
export function sole(foot, ankle, ahead) {
  const all = points(foot);
  if (all.length < 12) return null;
  const low = all.reduce((a, p) => Math.min(a, p.y), Number.POSITIVE_INFINITY);
  const down = all.filter((p) => p.y < low + 0.22 * (ankle.y - low)).map((p) => p.sub(ankle).dot(ahead));
  return { back: -Math.min(...down), front: Math.max(...down), low };
}
