// Check the actual baked hands and rigid accessories, including the last stride before the loop seam.
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationMixer, LoopOnce, Matrix4, MeshBasicMaterial, SkinnedMesh, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';

async function soldier(name: string) {
  const file = readFileSync(new URL(`../assets/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader();
  loader.register(() => ({ name: 'geometry-only', loadMaterial: async () => new MeshBasicMaterial() }));
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(file).buffer, '');
  scene.updateMatrixWorld(true);
  const mesh = scene.children[0];
  if (!(mesh instanceof SkinnedMesh)) throw Error('Expected one skinned soldier');
  const bone = (key: string) => {
    const joint = mesh.skeleton.getBoneByName(key);
    if (!joint) throw Error(key);
    const inverse = mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(joint)];
    const origin = joint.getWorldPosition(new Vector3());
    return {
      origin,
      pose: (v: Vector3) =>
        v.clone().add(origin).applyMatrix4(new Matrix4().multiplyMatrices(joint.matrixWorld, inverse)),
    };
  };
  return { scene, animations, mesh, right: bone('WristR'), left: bone('WristL') };
}

test.each([
  ['ranger-unit', new Vector3(0.008, -0.072, 0.011), new Vector3(0, -0.206, 0.056)],
  ['sniper', new Vector3(0.021, -0.068, 0.018), new Vector3(0, -0.292, 0.04)],
] as const)('%s keeps its support hand on the prop', async (name, palm, span) => {
  const { scene, animations, left, right } = await soldier(name);
  const mixer = new AnimationMixer(scene);
  const support = palm.clone().add(span);
  const cradle = new Vector3(-palm.x, palm.y, palm.z);
  for (const clip of animations) {
    if (clip.name === 'Die') continue;
    const action = mixer.clipAction(clip).setLoop(LoopOnce, 1).play();
    action.clampWhenFinished = true;
    let gap = 0;
    for (const time of clip.tracks[0].times) {
      mixer.setTime(time);
      scene.updateMatrixWorld(true);
      gap = Math.max(gap, left.pose(cradle).distanceTo(right.pose(support)));
    }
    expect(gap, clip.name).toBeLessThan(0.001);
    action.stop();
  }
});

test('guard grip crosses the palm and the blade curves away from the knuckles', async () => {
  const { mesh, right } = await soldier('guardsman');
  const { position, _part } = mesh.geometry.attributes;
  const palm = new Vector3(0.022, -0.076, 0.016);
  const tip = new Vector3();
  let closest = Number.POSITIVE_INFINITY;
  for (let i = 0; i < position.count; i++) {
    if (_part.getX(i) !== 6) continue;
    const point = new Vector3().fromBufferAttribute(position, i).sub(right.origin);
    if (point.z > tip.z) tip.copy(point);
    closest = Math.min(closest, point.distanceTo(palm));
  }
  expect(closest).toBeLessThan(0.035);
  expect(tip.z).toBeGreaterThan(0.6);
  expect(tip.y).toBeGreaterThan(palm.y);
});
