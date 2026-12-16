// Original two-handed arcs in model space. One clock per clip, with a common grip solver.
import { Quaternion, Vector3 } from 'three/webgpu';
import { mq, pos } from './mixamo-source.mjs';

function ramp(t, a, b) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}
function pose(rig, coil, drive, plant) {
  plant(rig, coil, drive);
  const body = rig.byName.get('spine');
  body.setRotation(
    new Quaternion(...body.getRotation())
      .multiply(mq(-0.105 * coil + 0.205 * drive, -0.62 * coil + 0.54 * drive, 0.24 * coil - 0.145 * drive))
      .toArray(),
  );
  return pos(rig.byName.get('chest'));
}

// The hilt travels across the waist. The hips lead, then the edge accelerates past centre.
function sweep(rig, t, plant) {
  const up = ramp(t, -0.73, -0.24);
  const hips = ramp(t, -0.255, 0.063);
  const cut = ramp(t, -0.146, 0.133);
  const reset = ramp(t, 0.32, 1.07);
  const coil = up - hips;
  const drive = hips - reset;
  const load = up - cut;
  const finish = cut - reset;
  const forward = 4 * cut * (1 - cut);
  const at = pose(rig, coil, drive, plant).add(
    new Vector3(
      -0.074 - 0.394 * load + 0.465 * finish + 0.01 * forward,
      -0.28 + 0.173 * load + 0.155 * finish - 0.026 * forward,
      0.329 - 0.175 * load - 0.133 * finish + 0.366 * forward,
    ),
  );
  const q = mq(
    -0.58 + 0.355 * load + 0.69 * finish - 0.041 * forward - 0.65 * ramp(t, 0.33, 0.65) * (1 - ramp(t, 0.67, 1.05)),
    -0.44 - 1.425 * load + 2.076 * finish - 0.165 * forward,
    -0.22 - 0.93 * load - 0.72 * finish,
  );
  return { at, q };
}

// The first half draws the sword upright for windwalk. The second drives a straight dash.
function cast(rig, t, plant) {
  const draw = ramp(t, 0, 0.35) - ramp(t, 0.62, 1.1);
  const load = ramp(t, 0.85, 1.1) - ramp(t, 1.1, 1.34);
  const thrust = ramp(t, 1.1, 1.34) - ramp(t, 1.53, 2.57);
  const at = pose(rig, 0.34 * draw + 0.72 * load, 0.83 * thrust, plant).add(
    new Vector3(
      -0.074 - 0.12 * draw - 0.33 * load + 0.032 * thrust,
      -0.28 + 0.18 * draw - 0.12 * load + 0.09 * thrust,
      0.329 + 0.108 * draw - 0.21 * load + 0.305 * thrust,
    ),
  );
  return {
    at,
    q: mq(
      -0.58 - 0.94 * draw + 0.58 * load + 0.56 * thrust,
      -0.44 + 0.51 * draw + 0.7 * load + 0.413 * thrust,
      -0.22 - 0.57 * thrust,
    ),
  };
}
export function sunPose(rig, name, t, hit, plant) {
  if (name === 'Attack') return sweep(rig, t - hit, plant);
  if (name === 'Cast') return cast(rig, t, plant);
  const beat = Math.sin(t * 2 * Math.PI);
  const spin = name === 'Spin';
  const center = spin ? pose(rig, 0.22, 0.53 + 0.16 * beat, plant) : pos(rig.byName.get('chest'));
  const at = center.add(
    new Vector3(
      spin ? -0.21 : -0.074,
      spin ? -0.16 + 0.17 * beat : -0.28 + (name === 'Walk' ? 0.023 * beat : 0),
      spin ? 0.505 : 0.329,
    ),
  );
  const q = spin ? mq(-0.165 * beat, -0.44, -1.26) : mq(-0.58 + (name === 'Walk' ? 0.05 * beat : 0), -0.44, -0.22);
  return { at, q };
}
