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
/** Points on the bodies of the sky forge that its light clings to, in their bones' axes (m). */
const pair = (name, bone, ...p) => ({ [`${name}0`]: [`${bone}R`, ...p], [`${name}1`]: [`${bone}L`, ...p] });
const feet = (...bones) => Object.fromEntries(bones.map((b, i) => [`foot${i}`, [b, 0, 0, 0]]));
const SKY = {
  U01: { ...feet('FootR', 'FootL'), ...pair('core', 'Hand', 0.15, -0.2, 0) },
  U02: { tip0: ['WingR3', -0.25, 0.85, 0.7], tip1: ['WingL3', 0.15, 0.95, -1.05], head: ['Head', 0.6, -0.4, 0] },
  U03: { core0: ['Head', 0.4, -0.25, 0] },
  U04: { core0: ['Dome', 0, -1.35, 0] },
  U05: { ...feet('TipR1', 'TipR2', 'TipL1', 'TipL2'), core0: ['Tail5', 1.4, -0.15, 0.5] },
  U06: {
    hub: ['Chest', -0.75, 0.35, 0],
    ...pair('hilt', 'Hand', 0.12, -0.3, 0),
    ...pair('guard', 'Hand', 0.55, -0.45, 0),
    ...pair('point', 'Hand', 0.55, -3.35, 0),
  },
  U07: {
    ...feet('FootFR', 'FootFL', 'FootBR', 'FootBL'),
    stack0: ['Chest', -0.95, 1.55, 0.95],
    stack1: ['Chest', -0.95, 1.55, -0.95],
    ...pair('hand', 'Hand', 0.2, -0.55, 0),
    heart: ['Chest', 0.9, 0.35, 0],
  },
  U08: { ...feet('PawR', 'PawL', 'PadR', 'PadL'), maw: ['Head', 0.9, -0.55, 0], heart: ['Chest', 0.6, -0.4, 0] },
  J2: {
    ...feet('PadR', 'PadL'),
    heart: ['Chest', 1.6, 0.55, 0.03],
    maw: ['Head', 0.87, -1.07, -0.54],
    tip0: ['WingR2', -0.4, -6.4, 3.1],
    tip1: ['WingL2', -0.4, -6.4, -3.1],
    ...pair('hand', 'Hand', 0.3, -0.4, 0),
  },
  J3: {
    ...feet('PadR', 'PadL'),
    heart: ['Chest', 1.37, 0.76, -0.01],
    tip0: ['WingR2', -0.15, 1.9, 2.8],
    tip1: ['LowR2', -0.15, -2.4, 2.5],
    tip2: ['LowL2', 0.08, -2.4, -2.6],
    tip3: ['WingL2', 0, 1.9, -2.9],
    ...pair('hand', 'Hand', 0.3, -0.4, 0),
  },
};
/** The names of those points, in the order they are baked. */
export const socketNames = (u) => Object.keys(SKY[u.url.replace('sky/', '')] ?? {});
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
  const own = SKY[u.url.replace('sky/', '')];
  return own ? Object.values(own).map(([name, ...p]) => bind(root, name, new T.Vector3(...p))) : null;
}
