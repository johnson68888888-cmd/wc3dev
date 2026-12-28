// Let the last cut run out into the actor's own idle. Hold the soles in place and ease the blade down.
import { AnimationMixer, Group, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { emit, getModel } from '../../../experiments/godot-siege/baker.mjs';

const { smoothstep, lerp } = MathUtils;
const v = (...xyz) => new Vector3(...xyz);

async function attach(spec, wrist) {
  const item = await getModel('models/blade-sword');
  const up = v(...spec.up).normalize();
  const front = v(...spec.front).normalize();
  const right = up.clone().cross(front).normalize();
  const grip = new Group();
  grip.position.fromArray(spec.pos);
  grip.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, up, front.crossVectors(right, up).normalize()));
  grip.scale.setScalar(spec.scale);
  grip.add(item.scene);
  wrist.add(grip);
  return item.parts[0];
}

function relax(actor, rig) {
  const { bone, reach, rotation, setWorld } = rig;
  const mixer = new AnimationMixer(actor.scene);
  const action = (name) => mixer.clipAction(actor.animations.find((c) => c.name === name)).play();
  const spin = action('Spin');
  const idle = action('Idle');
  spin.time = (spin.getClip().duration * 14 * 0.999999) / 19;
  let wrist;
  const arms = ['upperarm_r', 'forearm_r'].map(bone);
  const original = v(-0.36, -0.13, 0.924).normalize();
  return (time) => {
    const rise = smoothstep(time, 0.03, 0.69);
    const lower = smoothstep(time, 0.066, 0.66);
    const breathe = Math.sin(time * 3.17) * lower;
    spin.setEffectiveWeight(1 - rise);
    idle.setEffectiveWeight(rise);
    idle.time = time % idle.getClip().duration;
    mixer.update(0);
    actor.scene.updateMatrixWorld(true);
    wrist ??= rotation('hand_r');
    const from = arms.map((b) => b.quaternion.clone());
    const hand = v(-0.48, 0.97 + 0.011 * breathe, 0.289 + 0.026 * breathe);
    reach('upperarm_r', 'forearm_r', 'hand_r', hand, v(-0.46, -0.77, -1));
    for (const [i, b] of arms.entries()) b.quaternion.slerp(from[i], 1 - lower);
    actor.scene.updateMatrixWorld(true);
    const rest = v(-0.86, -0.344 + 0.014 * breathe, 0.29).normalize();
    const tilt = new Quaternion().setFromUnitVectors(original, rest).multiply(wrist);
    setWorld('hand_r', wrist.clone().slerp(tilt, lower));
  };
}

export async function settle(row, spec, actor, rig) {
  const blade = await attach(spec, actor.scene.getObjectByName(spec.bone));
  const start = row.after.at(-1) + 0.684;
  const end = row.life - row.hit;
  const frames = 44;
  const pose = relax(actor, rig);
  const matrices = [];
  emit('skill-rise', actor.parts[0], null, frames, (bake) => {
    for (let i = 0; i < frames; i++) {
      pose(lerp(0, end - start, i / (frames - 1)));
      actor.scene.updateMatrixWorld(true);
      matrices.push(blade.matrixWorld.clone());
      bake(i);
    }
  });
  emit('skill-lower', blade, null, frames, (bake) => {
    for (const [i, m] of matrices.entries()) bake(i, m);
  });
  return { start, end, frames };
}
