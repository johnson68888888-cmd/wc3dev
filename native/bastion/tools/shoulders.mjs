// In the old bind pose the king's upper ribs were rigidly attached to the pelvis. Split the
// load across the ribcage, the clavicle and the upper arm through the underarm fold.
import * as T from 'three';

const rise = (value, a, b) => T.MathUtils.smoothstep(value, a, b);
// A tail of red cloth between the legs used to follow the left thigh across the other heel.
// Share the centre fold with the belt, keeping the outer folds free to follow the two strides.
function hem(p, mix, pelvis, leftLeg, rightLeg) {
  const { y } = p;
  const x = Math.abs(p.x);
  const flap = (1 - rise(y, 0.46, 0.72)) * (1 - rise(x, 0.058, 0.215)) * rise(-p.z, 0.17, 0.28);
  const centre = 1 - Math.abs(2 * rise(p.x, -0.11, 0.11) - 1);
  const fold = centre * rise(y, 0.5, 0.67) * (1 - rise(y, 0.75, 0.88)) * (1 - rise(Math.abs(p.z), 0.11, 0.21));
  const change = flap * 0.65 + fold * 0.5;
  if (!change) return;
  const carry = flap > 0 ? 0.5 : 0.47;
  const left = rise(p.x, -0.13, 0.13);
  for (const [key, w] of mix) mix.set(key, w * (1 - change));
  const blend = (key, w) => mix.set(key, (mix.get(key) ?? 0) + change * w);
  blend(pelvis, carry);
  blend(leftLeg, left * (1 - carry));
  blend(rightLeg, (1 - left) * (1 - carry));
}

export function shoulders(part) {
  const { position, skinIndex, skinWeight } = part.geometry.attributes;
  const names = part.skeleton.bones.map((b) => b.name);
  const joint = (name) => {
    const index = names.indexOf(name);
    if (index < 0) throw Error('King joint ' + name);
    return index;
  };
  const p = new T.Vector3();
  const spine = joint('spine');
  const chest = joint('chest');
  const pelvis = joint('pelvis');
  const left = joint('thigh_l');
  const right = joint('thigh_r');
  const count = position.count;
  const index = new T.Uint16BufferAttribute(count * 4, 4);
  const weight = new T.Float32BufferAttribute(count * 4, 4);
  for (let i = 0; i < count; i++) {
    p.fromBufferAttribute(position, i);
    part.applyBoneTransform(i, p).applyMatrix4(part.matrixWorld);
    const x = Math.abs(p.x);
    const y = p.y;
    const along = rise(x, 0.2, 0.35) * (1 - rise(x, 0.52, 0.63));
    const blend =
      along * rise(y, 0.97, 1.16) * (1 - rise(y, 1.43, 1.61)) * (1 - rise(Math.abs(p.z + 0.036), 0.23, 0.32));
    const side = p.x < 0 ? 'Right' : 'Left';
    const arm = joint(p.x < 0 ? 'upperarm_r' : 'upperarm_l');
    const collar = joint('mixamorig' + side + 'Shoulder');
    const mix = new Map();
    const add = (key, amount) => mix.set(key, (mix.get(key) ?? 0) + amount);
    for (let c = 0; c < 4; c++) add(skinIndex.getComponent(i, c), skinWeight.getComponent(i, c) * (1 - blend));
    const edge = 0.235 + Math.max(0, 1.49 - y) * 0.39;
    const out = rise(x, edge, edge + 0.216);
    const rib = rise(y, 1.1, 1.39);
    const waist = 1 - rise(y, 1, 1.14);
    add(pelvis, waist * blend);
    add(spine, (1 - out) * (1 - rib) * (1 - waist) * blend);
    add(chest, (1 - out) * rib * (1 - waist) * blend);
    add(collar, (1 - out) * out * 0.94 * (1 - waist) * blend);
    add(arm, out * (1 - (1 - out) * 0.94) * (1 - waist) * blend);
    hem(p, mix, pelvis, left, right);
    const best = [...mix].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = best.reduce((n, e) => n + e[1], 0);
    for (const [c, [bone, amount]] of best.entries()) {
      index.setComponent(i, c, bone);
      weight.setComponent(i, c, amount / sum);
    }
  }
  part.geometry.setAttribute('skinIndex', index);
  part.geometry.setAttribute('skinWeight', weight);
}
