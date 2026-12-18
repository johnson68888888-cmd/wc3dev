// Reuse the soldier's actual Mixamo bind axes. Keep hand sockets, robe helpers and authored contact samples.
import { fileURLToPath } from 'node:url';
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';

const aliases = {
  Thigh: 'UpLeg',
  Shin: 'Leg',
  Toe: 'ToeBase',
  Clavicle: 'Shoulder',
  UpperArm: 'Arm',
  Forearm: 'ForeArm',
  Palm: 'HandIndex1',
  Index: 'HandIndex2',
  IndexTip: 'HandIndex3',
};
function soldierName(name) {
  const stem = aliases[name.slice(0, -1)];
  if (!stem) return name;
  return (name.endsWith('L') ? 'Left' : 'Right') + stem;
}

function axes(bone, basis) {
  const parent = basis.get(bone.getParentNode()) ?? new Quaternion();
  const toParent = parent.clone().invert();
  const own = basis.get(bone);
  const position = (v) => new Vector3(...v).applyQuaternion(toParent).toArray();
  const turn = (q) => new Quaternion(...q).premultiply(toParent).multiply(own).normalize().toArray();
  bone.setTranslation(position(bone.getTranslation())).setRotation(turn(bone.getRotation()));
  return { position, turn };
}

function orientClip(clip, transforms) {
  for (const ch of clip.listChannels()) {
    const tf = transforms.get(ch.getTargetNode());
    const convert = ch.getTargetPath() === 'rotation' ? tf.turn : tf.position;
    const out = ch.getSampler().getOutput();
    for (let i = 0; i < out.getCount(); i++) out.setElement(i, convert(out.getElement(i, [])));
  }
}

export async function priestRig(io, doc) {
  const file = fileURLToPath(new URL('../../src/assets/models/ranger-unit.glb', import.meta.url));
  const source = (await io.read(file)).getRoot().listSkins()[0];
  const orientations = new Map(source.listJoints().map((b) => [b.getName(), new Quaternion(...b.getWorldRotation())]));
  const skin = doc.getRoot().listSkins()[0];
  const bones = skin.listJoints();
  const basis = new Map();
  for (const b of bones) {
    const key = soldierName(b.getName());
    b.setName(key);
    basis.set(b, orientations.get(key) ?? new Quaternion());
    orientations.delete(key);
  }
  if (orientations.size) throw Error(`Missing soldier joints ${[...orientations].join()}`);
  const transforms = new Map(bones.map((b) => [b, axes(b, basis)]));
  const bind = skin.getInverseBindMatrices();
  for (const [i, b] of bones.entries())
    bind.setElement(i, new Matrix4().fromArray(b.getWorldMatrix()).invert().toArray());
  for (const clip of doc.getRoot().listAnimations()) orientClip(clip, transforms);
  skin.setName('Mixamo soldier - priest');
}
