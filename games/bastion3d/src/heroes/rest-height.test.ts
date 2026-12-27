// Do the full CPU skinning pass here instead of on every boot. These heights set actor and equipment scale.
import { Box3, type Object3D } from 'three/webgpu';
import { expect, test } from 'vitest';
import { BOSS_GLB } from '../data/boss-glb.ts';
import { GLB_HERO_KEYS, GLB_HEROES } from '../data/hero-glb.ts';
import { loadTestRig } from '../units/rig-fixture.ts';
import { mountProp } from './clip-motion.ts';
import { GLB_HERO_URLS } from './hero-glb-urls.ts';
import { padRig } from './rig-pad.ts';

function restHeight(scene: Object3D): number {
  padRig(scene);
  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene);
  return box.max.y - box.min.y;
}

test('the king keeps its exact scale without visiting its skinned vertices at boot', async () => {
  expect(restHeight((await loadTestRig('plague-king')).scene)).toBeCloseTo(BOSS_GLB.restH, 7);
});

test.each(GLB_HERO_KEYS)('%s bind height includes every socket and prop', async (key) => {
  const spec = GLB_HEROES[key];
  const { scene } = await loadTestRig(spec.name);
  for (const [i, socket] of spec.props.entries()) {
    const bone = scene.getObjectByName(socket.bone);
    if (!bone) throw new Error(socket.bone);
    const name = GLB_HERO_URLS[key].props[i].split('/').pop()?.split('.glb')[0];
    if (!name) throw new Error('Missing prop');
    bone.add(mountProp((await loadTestRig(name)).scene, socket));
  }
  expect(restHeight(scene)).toBeCloseTo(spec.restH, 7);
});
