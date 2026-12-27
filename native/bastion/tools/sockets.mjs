// Sample along with the vertex stream so cuts, scrubbing and half speed use the identical pose.
import * as T from 'three';

const vents = [
  ['R_Hand', -0.019, 0.108, 0.003],
  ['L_Hand', 0.012, 0.047, -0.007],
  ['Spine02', 0.188, 0.02, -0.057],
  ['R_Upperarm', 0.021, -0.059, -0.096],
  ['L_Upperarm', 0.025, -0.06, 0.094],
];
// The four antler points are given in the parent space after the actor's rest yaw.
const antlers = [
  [0.169, 1, 0.407],
  [-0.243, 0.987, 0.241],
  [0.291, 0.963, 0.273],
  [-0.294, 0.958, 0.133],
];
function bind(root, name, point) {
  const node = root.getObjectByName(name);
  if (!node) throw Error(`Missing ${name}`);
  return () =>
    node
      .localToWorld(point.clone())
      .toArray()
      .map((n) => Math.round(n * 100000) * 0.00001);
}
export function sockets(u, model) {
  const root = model.scene;
  root.updateMatrixWorld(true);
  if (u.wild === 'core:caldera') return vents.map(([name, ...p]) => bind(root, name, new T.Vector3(...p)));
  if (u.wild === 'core:crown-stag') {
    const head = root.getObjectByName('tripoHead_0');
    const handles = antlers.map((p) => {
      const local = new T.Vector3(...p).applyAxisAngle(new T.Vector3(0, 1, 0), -u.yaw);
      return bind(root, head.name, head.worldToLocal(local));
    });
    handles.push(bind(root, 'HeartCore', new T.Vector3()));
    return handles;
  }
  return null;
}
