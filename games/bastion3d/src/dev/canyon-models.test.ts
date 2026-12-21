// The field GLBs must decode with the game loader and keep their motion, sockets and contact timing.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationMixer, Box3, Mesh, type Object3D, Texture, Vector3 } from 'three/webgpu';
import { expect, test } from 'vitest';
import { CALDERA, RIFT, SPELLS } from '../data/caldera.ts';
import { CANYON_MODELS, type CanyonModel, STRIKE_PHASE } from '../data/canyon-lab.ts';
import { THORNWOOD_MODELS } from '../data/thornwood-lab.ts';

const canyon = new URL('../assets/canyon/', import.meta.url);
const forest = new URL('thornwood/', import.meta.url);
function sources(dir: URL) {
  return JSON.parse(readFileSync(new URL('sources.json', dir), 'utf8')) as {
    key: string;
    source: string;
    packed: string;
    input: string;
  }[];
}
const woodlandKeys = new Set(THORNWOOD_MODELS.map((a) => a.model));
test.each([
  [canyon, CANYON_MODELS],
  [forest, THORNWOOD_MODELS],
] as const)('all models in %s are reachable from the shared lab', (dir, models) => {
  const manifest = sources(dir);
  const keys = models.map((x) => x.model).sort();
  expect(manifest.map((x) => x.key).sort()).toEqual(keys);
  expect(
    readdirSync(dir)
      .filter((f) => f.endsWith('.glb'))
      .sort(),
  ).toEqual(keys.map((k) => `${k}.glb`));
});

async function decode(key: string) {
  const dir = woodlandKeys.has(key) ? forest : canyon;
  const manifest = sources(dir);
  const bytes = readFileSync(new URL(`${key}.glb`, dir));
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(manifest.find((m) => m.key === key)?.packed);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // WebGPU fills the KTX2 textures in the game. Geometry and skeleton evaluation need no GPU.
  loader.register(() => ({ name: 'KHR_texture_basisu', loadTexture: () => Promise.resolve(new Texture()) }));
  const rig = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
  if (dir === forest) rig.scene.rotation.y = -Math.PI / 2;
  return rig;
}

test('the walking bear faces travel through both footfalls, even with a turned reference mesh', async () => {
  const { scene, animations } = await decode('bear');
  const mixer = new AnimationMixer(scene);
  const clip = animations.find((a) => a.name === 'Walk');
  if (!clip) throw Error('Missing bear walk');
  const walk = mixer.clipAction(clip).play();
  const skull = scene.getObjectByName('tripoHead_4');
  const skin = scene.getObjectByProperty('isSkinnedMesh', true);
  if (!skull || !(skin instanceof Mesh)) throw Error('Missing bear head or skin');
  const p = new Vector3();
  const nose = new Vector3();
  const pivot = new Vector3();
  for (let i = 0; i < 8; i++) {
    mixer.setTime((i * walk.getClip().duration) / 8);
    scene.updateMatrixWorld(true);
    skull.getWorldPosition(pivot);
    nose.copy(pivot);
    for (let j = 0; j < skin.geometry.attributes.position.count; j += 3) {
      skin.getVertexPosition(j, p).applyMatrix4(skin.matrixWorld);
      if (p.y > pivot.y - 0.18 && p.z > nose.z) nose.copy(p);
    }
    expect(nose.z - pivot.z).toBeGreaterThan(0.17);
    expect(Math.abs(nose.x - pivot.x)).toBeLessThan(0.03);
  }
});

test('the siege fist reaches the start of the fissure while the feet stay on the ground', async () => {
  const { scene, animations } = await decode(CALDERA);
  const mixer = new AnimationMixer(scene);
  const slam = animations.find((c) => c.name === 'Fissure');
  if (!slam) throw Error('Missing Fissure');
  mixer.clipAction(slam).play();
  mixer.setTime(slam.duration * RIFT.start);
  scene.updateMatrixWorld(true);
  const p = new Vector3();
  const hits = [new Vector3(RIFT.x, 0, RIFT.z), new Vector3(-0.21, 0, -0.13), new Vector3(0.21, 0, 0.017)];
  const gaps = hits.map(() => Number.POSITIVE_INFINITY);
  scene.traverse((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
      for (const [j, at] of hits.entries()) gaps[j] = Math.min(gaps[j], p.distanceTo(at));
    }
  });
  expect(Math.max(...gaps)).toBeLessThan(0.025);
});

function checkGear(scene: Object3D, item: Extract<CanyonModel, { actor: object }>) {
  if (item.actor.shot === 'bolt' || item.actor.shot === 'grace' || item.model === 'woodland-pikeman') {
    expect(scene.getObjectByName('EquipmentSocket')?.parent?.name).toBe('R_Hand');
    for (const key of item.actor.shot === 'grace' ? ['Amber', 'PalmLight'] : [item.actor.shot ? 'Muzzle' : 'PikeTip'])
      expect(scene.getObjectByName(key)).toBeDefined();
  } else if (item.actor.shot || item.model === 'ogre' || item.model === 'hammer-guard')
    expect(scene.getObjectByName('Weapon')).toBeDefined();
}

test.each([...CANYON_MODELS, ...THORNWOOD_MODELS])(
  '$name loads at ground level and plays its authored clips at either speed',
  async (item) => {
    const { scene, animations } = await decode(item.model);
    expect(scene.getObjectByProperty('isMesh', true)).toBeInstanceOf(Mesh);
    if (!('actor' in item)) {
      expect(animations).toHaveLength(0);
      expect(Math.abs(new Box3().setFromObject(scene).min.y)).toBeLessThan(0.01);
      return;
    }
    const skills = item.model === CALDERA ? Object.keys(SPELLS) : [];
    const expected = item.actor.pacific ? ['Idle', 'Walk'] : ['Attack', 'Idle', 'Walk', ...skills];
    expect(animations.map((a) => a.name).sort()).toEqual(expected.sort());
    checkGear(scene, item);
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
  },
);
