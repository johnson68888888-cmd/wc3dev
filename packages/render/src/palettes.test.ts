// Cloning a skinned body creates a second palette for every mesh, even the shadow drawn on its bones.
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Bone, Group, Matrix4, Skeleton, SkinnedMesh } from 'three/webgpu';
import { expect, it } from 'vitest';
import { sharePalettes } from './palettes.ts';

function pair(): Group {
  const root = new Group();
  const b = new Bone();
  root.add(b);
  const skin = new Skeleton([b]);
  for (let i = 0; i < 2; i++) {
    const m = new SkinnedMesh();
    m.bind(skin, new Matrix4().makeTranslation(i, 0, 0));
    root.add(m);
  }
  return root;
}
it('shares bone updates between cloned bodies and shadows but never between actors or bind matrices', () => {
  const root = pair();
  const a = clone(root);
  const b = clone(root);
  const one = a.children[1] as SkinnedMesh;
  const shadow = a.children[2] as SkinnedMesh;
  expect(one.skeleton).not.toBe(shadow.skeleton);
  sharePalettes(a, 65);
  sharePalettes(b, 65);
  expect(one.skeleton).toBe(shadow.skeleton);
  expect(one.skeleton).not.toBe((b.children[1] as SkinnedMesh).skeleton);
  expect(one.bindMatrix.elements[12]).toBe(0);
  expect(shadow.bindMatrix.elements[12]).toBe(1);
  expect(one.skeleton.bones).toHaveLength(65);
  expect((root.children[1] as SkinnedMesh).skeleton.bones).toHaveLength(1);
  a.children[0].position.x = 4;
  a.updateMatrixWorld();
  one.skeleton.update();
  expect(shadow.skeleton.boneMatrices?.[12]).toBe(4);
  expect(shadow.skeleton.boneMatrices?.[64 * 16 + 12]).toBe(4);
  expect((b.children[1] as SkinnedMesh).skeleton.boneMatrices?.[12]).toBe(0);
});

it('keeps two inverse binds or two distinct bone instances separate', () => {
  const a = clone(pair());
  const one = a.children[1] as SkinnedMesh;
  const shadow = a.children[2] as SkinnedMesh;
  shadow.skeleton.boneInverses = [new Matrix4().makeScale(1, 2, 3)];
  sharePalettes(a, 1);
  expect(one.skeleton).not.toBe(shadow.skeleton);
  shadow.skeleton.boneInverses = one.skeleton.boneInverses;
  shadow.skeleton.bones = [new Bone()];
  sharePalettes(a, 1);
  expect(one.skeleton).not.toBe(shadow.skeleton);
});
