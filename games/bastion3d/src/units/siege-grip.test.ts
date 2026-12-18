// Check baked grips against the shaft and the two side handles, including between sample keys.
import { AnimationMixer, SkinnedMesh, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { loadTestRig } from './rig-fixture.ts';

test.each(['witch', 'mortar'] as const)('%s keeps the weapon in the palm across all clips', async (key) => {
  const { scene, animations } = await loadTestRig(key);
  const mesh = scene.children[0];
  if (!(mesh instanceof SkinnedMesh)) throw Error('Missing skin');
  const { bones, boneInverses } = mesh.skeleton;
  const grip = bones.findIndex((b) => b.name === 'GripR');
  const mixer = new AnimationMixer(scene);
  const gun = key === 'mortar';
  const sides = gun ? [-1, 1] : [-1];
  const gap = (sign: number) => {
    const bone = mesh.skeleton.getBoneByName(sign < 0 ? 'PalmR' : 'PalmL');
    if (!bone) throw Error('Missing palm');
    const hand = bone.localToWorld(new Vector3(-sign * (gun ? 0.029 : 0.018), -0.015, 0));
    const point = gun ? new Vector3(-0.24 + sign * 0.196, 0.917, 0.2) : new Vector3(-0.367, 0.8, 0.045);
    const contact = point.applyMatrix4(boneInverses[grip]).applyMatrix4(bones[grip].matrixWorld);
    return hand.distanceTo(contact);
  };
  for (const clip of animations) {
    mixer.stopAllAction();
    mixer.clipAction(clip).play();
    let worst = 0;
    for (let i = 0; i < 80; i++) {
      mixer.setTime((clip.duration * i) / 80);
      scene.updateMatrixWorld(true);
      for (const sign of sides) {
        worst = Math.max(worst, gap(sign));
      }
    }
    expect(worst, clip.name).toBeLessThan(0.004);
  }
});
