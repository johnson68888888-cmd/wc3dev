// The Thornwood lab effects find their bones on both delivered rigs, sit on the meshes they were measured on, hear the
// walking feet plant, and each lab cast ends before the next one.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationMixer, Box3, Group, type SkinnedMesh, Texture, Vector3 } from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';

import { THORNWOOD_MODELS } from '../data/thornwood-lab.ts';
import { NET_CAST, THORN_BLOOM, THORN_TIDE, WITHER } from '../data/thornwood-skills.ts';
import { SPENT } from '../thornwood/woodland-thorns.ts';
import { anchor, Feet } from '../thornwood/woodland-track.ts';
import { woodlandWork } from './woodland-stage.ts';

// the effects read the camera only while drawing; building them needs no canvas
// a flat clearing stands in for the lab map
vi.mock('../world/heights.ts', () => ({ groundY: () => 0 }));
vi.mock('../render/render.ts', async () => ({ camera: new (await import('three/webgpu')).PerspectiveCamera() }));

async function open(folder: string, key: string) {
  const bytes = readFileSync(new URL(`${folder}/${key}.glb`, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'KHR_texture_basisu', loadTexture: () => Promise.resolve(new Texture()) }));
  return loader.parseAsync(Uint8Array.from(bytes).buffer, '');
}

async function rig(key: string, original = false) {
  const gltf = await open(
    original
      ? 'neutral-originals'
      : existsSync(new URL(`../assets/thornwood/${key}.glb`, import.meta.url))
        ? '../assets/thornwood'
        : 'thornwood',
    key,
  );
  const item = THORNWOOD_MODELS.find((m) => m.model === key);
  if (!item) throw Error(`No exhibit ${key}`);
  const root = 'actor' in item ? new Group() : gltf.scene;
  if (root !== gltf.scene) {
    gltf.scene.rotation.y = -Math.PI / 2;
    root.add(gltf.scene);
  } else root.rotation.y = -Math.PI / 2;
  root.position.set(item.x, 0, item.z);
  root.scale.setScalar(item.scale);
  root.updateMatrixWorld(true);
  return { root, clips: gltf.animations, item };
}

test.each(THORNWOOD_MODELS.map((m) => m.model))(
  '%s effects build on the optimized and the original rig',
  async (key) => {
    for (const original of [false, true]) {
      const { root } = await rig(key, original);
      expect(() => woodlandWork(root, key)).not.toThrow();
    }
  },
);

// Nose, tusks, fangs, glands and spinneret were measured on the rest-pose skin; each must touch that skin.
const surface = [
  ['crown-stag', 'tripoHead_1', [0, 0.575, 0.372]],
  ['tusk-boar', 'bone_19', [0, 0.205, 0.47]],
  ['tusk-boar', 'bone_19', [0.12, 0.15, 0.42]],
  ['caravan-yak', 'tripoHead_2', [0.04, 0.36, 0.47]],
  ['iron-stag-beetle', 'tripoSpine_0', [0.22, 0.18, -0.12]],
  ['web-spider', 'bone_26', [0, 0.42, -0.34]],
] as const;
test.each(surface)('%s anchor on %s touches its skin', async (key, bone, point) => {
  const { root } = await rig(key);
  const mount = anchor(root, bone, point);
  const at = mount.getWorldPosition(new Vector3());
  const skin = root.getObjectByProperty('isSkinnedMesh', true) as SkinnedMesh;
  skin.skeleton.update();
  const v = new Vector3();
  let gap = Number.POSITIVE_INFINITY;
  for (let i = 0; i < skin.geometry.attributes.position.count; i += 2) {
    skin.getVertexPosition(i, v).applyMatrix4(skin.matrixWorld);
    gap = Math.min(gap, v.distanceTo(at));
  }
  const item = THORNWOOD_MODELS.find((m) => m.model === key);
  expect(gap / (item?.scale ?? 1)).toBeLessThan(0.05);
});

test.each([
  ['crown-stag', ['ForeL_Hoof', 'ForeR_Hoof', 'HindL_Hoof', 'HindR_Hoof']],
  ['tusk-boar', ['ForeL_Hoof', 'ForeR_Hoof', 'HindL_Hoof', 'HindR_Hoof']],
  ['caravan-yak', ['tripo0_Left_Limb_2', 'tripo0_Right_Limb_2', 'HindL2', 'HindR2']],
  ['tomb-oak', ['L_Foot', 'R_Foot']],
] as const)('%s walk plants every foot in each stride', async (key, bones) => {
  const { root, clips } = await rig(key);
  const feet = new Feet(root, bones);
  const walk = clips.find((c) => c.name === 'Walk');
  if (!walk) throw Error(`${key} has no Walk`);
  const mixer = new AnimationMixer(root);
  mixer.clipAction(walk).play();
  const planted = new Set<number>();
  for (let i = 0; i <= 120; i++) {
    mixer.setTime((i / 60) * walk.duration);
    root.updateMatrixWorld(true);
    feet.step(i === 0, (_, foot) => planted.add(foot));
  }
  expect([...planted].sort()).toEqual(bones.map((_, i) => i));
});

test.each([THORN_TIDE, THORN_BLOOM])('$name has crumbled away before the next cast begins', async (skill) => {
  const { clips } = await rig('crown-stag');
  const attack = clips.find((c) => c.name === 'Attack');
  if (!attack) throw Error('Missing stag attack');
  const hit = STRIKE_PHASE * attack.duration;
  expect(hit).toBeGreaterThan(skill.warn);
  expect(hit + skill.wave + skill.hold + 0.4 + SPENT * WITHER).toBeLessThan(attack.duration + skill.rest);
});

test('the thrown net has frayed away before the next cast begins', async () => {
  const { clips } = await rig('net-hunter');
  const attack = clips.find((c) => c.name === 'Attack');
  if (!attack) throw Error('Missing hunter attack');
  const { flight, settle, hold, fray, rest } = NET_CAST;
  expect(STRIKE_PHASE * attack.duration + flight + settle + hold + fray).toBeLessThan(attack.duration + rest);
});

// The effects scale and sink these pieces by metres, so a re-export must keep the unit size and the ground plane.
const props = ['thornwood/props', '../assets/thornwood/props'].flatMap((folder) =>
  readdirSync(new URL(folder, import.meta.url))
    .filter((f) => f.endsWith('.glb'))
    .map((file) => [file, folder] as const),
);
test.each(props)('%s is one unit long and stands on the ground', async (file, folder) => {
  const { scene } = await open(folder, file.slice(0, -4));
  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene);
  const size = box.getSize(new Vector3());
  expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(1, 1);
  if (file === 'hunter-bolt.glb') expect(size.z).toBeCloseTo(1, 1);
  else expect(box.min.y).toBeCloseTo(0, 1);
});
