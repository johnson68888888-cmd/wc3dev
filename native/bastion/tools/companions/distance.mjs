// Evaluate the fan while it is spread. A rest-space weld would collapse the nine independent fox tails.
import { AnimationMixer, Vector3 } from 'three';
import { MeshoptSimplifier as reduce } from 'three/addons/libs/meshopt_simplifier.module.js';

await reduce.ready;

function spread(model, part, n) {
  const mixer = new AnimationMixer(model.scene);
  const idle = model.animations.find((a) => a.name === 'Idle');
  const clip = mixer.clipAction(idle);
  clip.play();
  mixer.update(0.291);
  model.scene.updateMatrixWorld(true);
  part.skeleton.update();
  const data = new Float32Array(n * 3);
  const p = new Vector3();
  for (let i = 0; i < n; i++) part.getVertexPosition(i, p).toArray(data, i * 3);
  clip.stop();
  return data;
}

function checkFan(part, indices) {
  const bones = part.skeleton.bones;
  const { skinIndex, skinWeight } = part.geometry.attributes;
  const count = Array(9).fill(0);
  for (const i of new Set(indices)) {
    for (let j = 0; j < 4; j++) {
      if (skinWeight.getComponent(i, j) < 0.29) continue;
      const name = bones[skinIndex.getComponent(i, j)].name;
      if (name.startsWith('Silk')) count[Number(name.slice(4))]++;
    }
  }
  if (Math.min(...count) < 28) throw Error(`Undersampled outer plume ${count}`);
  console.log('fox outer joints (far)', count.join(' '));
}

export function distant(key, model, part, channels) {
  const full = Uint32Array.from(part.geometry.index.array);
  const n = channels[0].length / 3;
  const fan = key === 'fox';
  const position = fan ? spread(model, part, n) : channels[0];
  const target = fan ? 13500 : Math.min(7800, Math.floor(full.length / 10));
  const [indices] = reduce.simplifyWithAttributes(
    full,
    position,
    3,
    channels[2],
    2,
    [0.087, 0.087],
    null,
    target * 3,
    0.096,
    ['Permissive', 'Prune'],
  );
  if (fan) checkFan(part, indices);
  if (indices.length < 3 || indices.length > full.length) throw Error(`Invalid reduction for ${key}`);
  return indices;
}
