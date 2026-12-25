// Writes a posed actor as a plain glTF binary: one skinned mesh, its clips, and the original texture bytes.
import { Vector3 } from 'three';
import { req } from '../characters/deps.mjs';

const { Document, NodeIO } = req('@gltf-transform/core');

/** `clips`: { name, times, turns: per bone Float32Array(4·n), shifts: Map(bone index, Float32Array(3·n)) }. */
export async function writeActor(file, body, clips, extras = {}) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const add = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const material = doc.createMaterial('body').setRoughnessFactor(1).setMetallicFactor(1);
  const tile = (t, name) => doc.createTexture(name).setImage(t.getImage()).setMimeType(t.getMimeType());
  material.setBaseColorTexture(tile(body.maps.color, 'color'));
  material.setMetallicRoughnessTexture(tile(body.maps.rough, 'rough'));
  material.setNormalTexture(tile(body.maps.normal, 'normal'));
  const prim = doc.createPrimitive().setMaterial(material);
  const count = body.position.length / 3;
  prim.setIndices(add('SCALAR', count > 65535 ? body.index : Uint16Array.from(body.index)));
  prim.setAttribute('POSITION', add('VEC3', body.position));
  prim.setAttribute('NORMAL', add('VEC3', body.normal));
  prim.setAttribute('TEXCOORD_0', add('VEC2', body.uv));
  const mesh = doc.createMesh('body').addPrimitive(prim);
  const scene = doc.createScene().setExtras(extras);
  const root = doc.createNode('actor');
  const shape = doc.createNode('body').setMesh(mesh);
  scene.addChild(root);
  root.addChild(shape);
  doc.getRoot().setDefaultScene(scene);
  if (body.bones) {
    prim.setAttribute('JOINTS_0', add('VEC4', Uint8Array.from(body.joints)));
    prim.setAttribute('WEIGHTS_0', add('VEC4', body.weights));
    const nodes = body.bones.map((b) => doc.createNode(b.name));
    const inverse = new Float32Array(nodes.length * 16);
    body.bones.forEach((b, i) => {
      const from = b.parent < 0 ? new Vector3() : body.bones[b.parent].head;
      nodes[i].setTranslation(b.head.clone().sub(from).toArray());
      (b.parent < 0 ? root : nodes[b.parent]).addChild(nodes[i]);
      inverse.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.head.x, -b.head.y, -b.head.z, 1], i * 16);
    });
    const skin = doc.createSkin().setInverseBindMatrices(add('MAT4', inverse)).setSkeleton(nodes[0]);
    for (const n of nodes) skin.addJoint(n);
    shape.setSkin(skin);
    for (const c of clips) {
      const clip = doc.createAnimation(c.name);
      const times = add('SCALAR', c.times);
      const track = (node, path, type, array) => {
        const sampler = doc
          .createAnimationSampler()
          .setInput(times)
          .setOutput(add(type, array))
          .setInterpolation('LINEAR');
        clip.addSampler(sampler);
        clip.addChannel(doc.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
      };
      c.turns.forEach((a, i) => {
        track(nodes[i], 'rotation', 'VEC4', a);
      });
      for (const [i, a] of c.shifts) track(nodes[i], 'translation', 'VEC3', a);
    }
  }
  await new NodeIO().write(file, doc);
}
