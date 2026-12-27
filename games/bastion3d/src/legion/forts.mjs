// The same fitted parts serve horizontal and vertical gates and every firing direction.
import { markLate, partSignal } from '@wc3dev/render';
import { gateLift } from '../buildings/gate-lift.ts';
import { Mechanisms } from '../render/mechanisms.ts';
import { gatePose, hotStone, towerPose } from './fort-motion.mjs';
import { mounts, prepare as split } from './fort-parts.mjs';

import volley from './fort-volley.mjs';

const batches = new Mechanisms();
function prepare(root, id, lod) {
  const low = split(root, id, lod);
  if (!mounts[id]) return;
  if (id === 'D05') hotStone(root.getObjectByName('payload'), partSignal);
  markLate(batches.prepare(id, root, low));
}

function mount(root, id) {
  if (id !== 'D02') volley.warm();
  const a = mounts[id];
  const heat = { value: 0 };
  const pose = id === 'D02' ? null : towerPose(root, id, a, heat);
  // The gem's transparent edge lines stay on the articulated clone.
  root.traverse((o) => {
    if (o.isMesh) o.layers.disableAll();
  });
  return {
    step(b, t, dt) {
      if (pose) pose(b, t - b.shotT, t);
      else gatePose(root, gateLift(b, dt), a.actual[2]);
    },
    submit() {
      root.parent.updateWorldMatrix(true, false);
      batches.pose(id, root, heat.value);
    },
  };
}
export default {
  includes: (id) => id === 'D01' || Object.hasOwn(mounts, id),
  prepare,
  mount,
  finish: () => batches.finish(),
};
