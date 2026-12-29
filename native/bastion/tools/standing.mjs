// Sample both death motions from the first idle pose at the same intervals.
import * as T from 'three';

export const KEYS = 30;
export const soft = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};

/** All bones as they stand at the start of the idle clip, and the way back to that. */
export function standing(m) {
  const bones = [];
  m.scene.traverse((o) => o.isBone && bones.push(o));
  const mixer = new T.AnimationMixer(m.scene);
  mixer.clipAction(m.animations.find((c) => c.name === 'Idle')).play();
  mixer.update(0);
  const rest = bones.map((b) => [b.position.clone(), b.quaternion.clone()]);
  mixer.stopAllAction();
  mixer.uncacheRoot(m.scene);
  const back = () => {
    for (const [k, b] of bones.entries()) {
      b.position.copy(rest[k][0]);
      b.quaternion.copy(rest[k][1]);
    }
    m.scene.updateMatrixWorld(true);
  };
  return { bones, back };
}
