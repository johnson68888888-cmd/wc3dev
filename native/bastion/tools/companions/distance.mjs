// Share positions across both detail levels and correct UV island boundaries after simplification.

import { AnimationMixer, BufferAttribute, BufferGeometry, Vector3 } from 'three';
// Evaluate the fan while it is spread. A rest-space weld would collapse the nine independent fox tails.
import { MeshoptSimplifier as reduce } from 'three/addons/libs/meshopt_simplifier.module.js';
import { tangentFrame } from '../surfaces.mjs';
import { charts } from '../weave.mjs';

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
  let full = Uint32Array.from(part.geometry.index.array);
  const n = channels[0].length / 3;
  const fan = key === 'fox';
  const position = fan ? spread(model, part, n) : channels[0];
  // A bolt can cross the screen in a fraction of a second. The full detail source also serves
  // the static lab display. Preserve its islands while keeping each projectile light.
  if (key === 'bolt') {
    full = reduce.simplifyWithAttributes(full, position, 3, channels[2], 2, [0.113, 0.113], null, 5844, 0.052, [
      'Prune',
      'Permissive',
    ])[0];
  }
  const target = fan ? 13500 : Math.min(7800, Math.floor(full.length / 10));
  // A decimated finger pad cuts a chord through the shaft. Keep the closed grip in both meshes.
  const start = part.geometry.userData.gloveStart;
  const lock = start !== undefined ? new Uint8Array(n).fill(1, start) : null;
  const simplify = (flags) =>
    reduce.simplifyWithAttributes(full, position, 3, channels[2], 2, [0.087, 0.087], lock, target * 3, 0.096, flags)[0];
  let indices = simplify(['Prune']);
  if (indices.length > target * 3.5) {
    indices = simplify(['Prune', 'Permissive']);
  }
  if (fan) checkFan(part, indices);
  if (indices.length < 3 || indices.length > full.length) throw Error(`Invalid reduction for ${key}`);
  const both = new Uint32Array(full.length + indices.length);
  both.set(full);
  both.set(indices, full.length);
  repaint(part.geometry, channels, both);
  return [both.subarray(0, full.length), both.subarray(full.length)];
}

// A permissive collapse can weld two different UV islands. Keep the index budget and the original
// skin weights. Only split a corner when it needs a different paint coordinate at distance.
function extend(data, src) {
  const n = data[0].length / 3;
  for (let i = 0; i < data.length; i++) {
    const old = data[i];
    const stride = old.length / n;
    const result = new Float32Array(old.length + stride * src.length);
    result.set(old);
    for (const [j, pair] of src.entries()) {
      const id = pair[i === 2 ? 1 : 0];
      for (let k = 0; k < stride; k++) result[(n + j) * stride + k] = old[id * stride + k];
    }
    data[i] = result;
  }
}

function repaint(g, data, indices) {
  const colors = charts(g, indices);
  const n = g.attributes.position.count;
  const list = [];
  const pairs = new Map();
  for (let i = 0; i < indices.length; i++) {
    const old = indices[i];
    const paint = colors[i];
    if (old === paint) continue;
    const key = old * n + paint;
    if (!pairs.has(key)) {
      pairs.set(key, n + list.length);
      list.push([old, paint]);
    }
    indices[i] = pairs.get(key);
  }
  if (list.length) {
    extend(data, list);
    const far = new BufferGeometry();
    far.setIndex(new BufferAttribute(indices, 1));
    for (const [i, name] of ['position', 'normal', 'uv'].entries()) {
      far.setAttribute(name, new BufferAttribute(data[i], i === 2 ? 2 : 3));
    }
    const axis = tangentFrame(far).attributes.tangent.array;
    data[3].set(axis.subarray(n * 4), n * 4);
  }
}
