// The optional review GLBs must decode with the game loader and keep their motion, sockets and contact timing.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationMixer, Box3, Mesh, Texture, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { CANYON_MODELS, STRIKE_PHASE } from '../data/canyon-lab.ts';

const dir = new URL('./iron/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('sources.json', dir), 'utf8')) as {
  key: string;
  source: string;
  packed: string;
  input: string;
}[];

test('each model in the optional pack is reachable from the shared lab', () => {
  const keys = CANYON_MODELS.map((x) => x.model).sort();
  expect(manifest.map((x) => x.key).sort()).toEqual(keys);
  expect(
    readdirSync(dir)
      .filter((f) => f.endsWith('.glb'))
      .sort(),
  ).toEqual(keys.map((k) => `${k}.glb`));
});

async function decode(key: string) {
  const bytes = readFileSync(new URL(`${key}.glb`, dir));
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(manifest.find((m) => m.key === key)?.packed);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // WebGPU fills the KTX2 textures in the game. Geometry and skeleton evaluation need no GPU.
  loader.register(() => ({ name: 'KHR_texture_basisu', loadTexture: () => Promise.resolve(new Texture()) }));
  return loader.parseAsync(Uint8Array.from(bytes).buffer, '');
}

test.each(CANYON_MODELS)('$name loads at ground level and plays its authored clips at either speed', async (item) => {
  const { scene, animations } = await decode(item.model);
  expect(scene.getObjectByProperty('isMesh', true)).toBeInstanceOf(Mesh);
  if (!('actor' in item)) {
    expect(animations).toHaveLength(0);
    expect(Math.abs(new Box3().setFromObject(scene).min.y)).toBeLessThan(0.01);
    return;
  }
  expect(animations.map((a) => a.name).sort()).toEqual(['Attack', 'Idle', 'Walk']);
  if (item.actor.shot || item.model === 'ogre' || item.model === 'hammer-guard')
    expect(scene.getObjectByName('Weapon')).toBeDefined();
  const mixer = new AnimationMixer(scene);
  for (const clip of animations) {
    const action = mixer.clipAction(clip).reset().play();
    const phase = clip.name === 'Attack' ? STRIKE_PHASE : 0.25;
    mixer.update(0);
    const base = scene.getObjectsByProperty('isBone', true);
    expect(base.length).toBeGreaterThan(8);
    const rest = base.map((b) => b.quaternion.clone());
    mixer.update(clip.duration * phase);
    expect(
      base.some((b, i) => b.quaternion.angleTo(rest[i]) > 0.001),
      clip.name,
    ).toBe(true);
    const pose = base.map((b) => b.quaternion.clone());
    action.reset().setEffectiveTimeScale(0.5);
    mixer.update(clip.duration * phase * 2);
    expect(
      base.every((b, i) => b.quaternion.angleTo(pose[i]) < 0.003),
      clip.name,
    ).toBe(true);
    if (clip.name === 'Attack' && !item.actor.shot) {
      scene.updateMatrixWorld(true);
      const at = new Vector3(...item.actor.contact);
      const point = new Vector3();
      let gap = Number.POSITIVE_INFINITY;
      scene.traverse((mesh) => {
        if (!(mesh instanceof Mesh)) return;
        for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
          mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
          gap = Math.min(gap, at.distanceToSquared(point));
        }
      });
      expect(Math.sqrt(gap) * item.scale).toBeLessThan(0.07);
    }
    action.stop();
  }
});
