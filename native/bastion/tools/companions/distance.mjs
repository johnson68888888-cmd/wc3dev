// Evaluate the fan while it is spread. A rest-space weld would collapse the nine independent fox tails.
import { AnimationMixer, BufferAttribute, Vector3 } from 'three';
import { MeshoptSimplifier as reduce } from 'three/addons/libs/meshopt_simplifier.module.js';
import { mend } from '../mend.mjs';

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

/** The numbers of an attribute that may be interleaved with others. */
const plain = (a) =>
  Float32Array.from({ length: a.count * a.itemSize }, (_, i) =>
    a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize),
  );

/** The far index list. A model whose picture is cut too small to thin along its seams gets extra vertices for it. */
export function distant(key, model, part) {
  const full = Uint32Array.from(part.geometry.index.array);
  const { position, uv } = part.geometry.attributes;
  const fan = key === 'fox';
  const places = fan ? spread(model, part, position.count) : plain(position);
  const target = fan ? 13500 : Math.min(7800, Math.floor(full.length / 10));
  const picture = plain(uv);
  const thin = (error, flags) =>
    reduce.simplifyWithAttributes(full, places, 3, picture, 2, [0.087, 0.087], null, target * 3, error, flags)[0];
  let indices = thin(0.2, ['Prune']);
  if (indices.length > target * 3 * 1.2) {
    // Crossing the seams tears triangles across the picture, so those take the colour of a sound neighbour.
    const near = part.geometry.index;
    part.geometry.setIndex(new BufferAttribute(thin(0.096, ['Permissive', 'Prune']), 1));
    const torn = mend(part);
    indices = Uint32Array.from(part.geometry.index.array);
    part.geometry.setIndex(near);
    console.log(key, 'far triangles recoloured', torn);
  }
  if (fan) checkFan(part, indices);
  if (indices.length < 3 || indices.length > full.length) throw Error(`Invalid reduction for ${key}`);
  return indices;
}
