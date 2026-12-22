// The same fitted parts serve horizontal and vertical gates and every firing direction.
import { gateLift } from '../buildings/gate-lift.ts';
import { gatePose, towerPose } from './fort-motion.mjs';
import { mounts, prepare } from './fort-parts.mjs';

function mount(root, id) {
  const a = mounts[id];
  const pose = id === 'D02' ? null : towerPose(root, id, a);
  return {
    step(b, t, dt) {
      if (pose) pose(b, t - b.shotT, t);
      else gatePose(root, gateLift(b, dt), a.actual[2]);
    },
    dispose() {
      if (id === 'D05') root.getObjectByName('payload').material.dispose();
    },
  };
}
export default { includes: (id) => id === 'D01' || Object.hasOwn(mounts, id), prepare, mount };
