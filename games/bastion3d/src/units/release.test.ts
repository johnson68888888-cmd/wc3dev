// Validate actor-space release points against the shipped props, including the separately mounted hero bow.
import { AnimationMixer, Box3, SkinnedMesh, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { GLB_HEROES } from '../data/hero-glb.ts';
import { RELEASE_POINTS } from '../data/release.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { mountProp, shapeClips } from '../heroes/clip-motion.ts';
import { loadTestRig } from './rig-fixture.ts';

test.each(['ranger', 'sniper', 'firebearer', 'mortar'] as const)(
  '%s release follows the rigid accessory at the strike key',
  async (key) => {
    const { scene, animations } = await loadTestRig(key === 'ranger' ? 'ranger-unit' : key);
    const mesh = scene.children[0];
    if (!(mesh instanceof SkinnedMesh)) throw Error('Missing actor skin');
    const clip = animations.find((a) => a.name === 'Attack');
    if (!clip) throw Error('Missing attack');
    const mixer = new AnimationMixer(scene);
    mixer.clipAction(clip).play();
    mixer.setTime(clip.duration * ZOMBIE.hitAt);
    scene.updateMatrixWorld(true);
    const part = mesh.geometry.attributes._part;
    const points: Vector3[] = [];
    for (let i = 0; i < part.count; i++) if (part.getX(i) === 6) points.push(mesh.getVertexPosition(i, new Vector3()));
    const box = new Box3().setFromPoints(points);
    // The mortar is pitched upwards. Sample the muzzle ring along its bind-pose axis.
    if (key === 'mortar') {
      const rim: Vector3[] = [];
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < part.count; i++)
        if (part.getX(i) === 6 && pos.getY(i) >= 1.507) rim.push(mesh.getVertexPosition(i, new Vector3()));
      expect(rim.length).toBeGreaterThan(20);
      const p = box.setFromPoints(rim).getCenter(new Vector3());
      expect(p.distanceTo(new Vector3(...RELEASE_POINTS.mortar))).toBeLessThan(0.003);
      return;
    }
    const end = box.max.z;
    if (key !== 'firebearer') box.setFromPoints(points.filter((p) => p.z >= end - 0.03));
    const p = box.getCenter(new Vector3());
    if (key !== 'firebearer') p.z = end;
    expect(p.distanceTo(new Vector3(...RELEASE_POINTS[key]))).toBeLessThan(0.003);
  },
);

test('the watchman releases from his mounted bow after in-game clip shaping', async () => {
  const { scene, animations } = await loadTestRig('ranger');
  const spec = GLB_HEROES.hero;
  shapeClips(animations, 'hero');
  const prop = spec.props[0];
  const grip = mountProp((await loadTestRig('ranger-bow')).scene, prop);
  const hand = scene.getObjectByName(prop.bone);
  if (!hand) throw Error('Missing hand');
  hand.add(grip);
  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene);
  const mixer = new AnimationMixer(scene);
  const clip = animations.find((c) => c.name === 'Attack');
  if (!clip) throw Error('Missing attack');
  mixer.clipAction(clip).play();
  mixer.setTime(spec.attack.hit);
  const p = grip.getWorldPosition(new Vector3()).multiplyScalar(spec.perSc / (box.max.y - box.min.y));
  expect(p.distanceTo(new Vector3(...RELEASE_POINTS.hero))).toBeLessThan(0.003);
});
