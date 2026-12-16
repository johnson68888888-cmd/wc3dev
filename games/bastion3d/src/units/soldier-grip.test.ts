// Check the actual baked hands and rigid accessories, including the last stride before the loop seam.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  AnimationMixer,
  Group,
  LoopOnce,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  SkinnedMesh,
  Vector3,
} from 'three/webgpu';
import { expect, test } from 'vitest';
import { GLB_HEROES } from '../data/hero-glb.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { mountProp, shapeClips } from '../heroes/clip-motion.ts';

async function rig(name: string) {
  const file = readFileSync(new URL(`../assets/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'geometry-only', loadMaterial: async () => new MeshBasicMaterial() }));
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(file).buffer, '');
  scene.updateMatrixWorld(true);
  return { scene, animations };
}
async function soldier(name: string) {
  const { scene, animations } = await rig(name);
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

async function sword(key: 'lichking' | 'blademaster') {
  const spec = GLB_HEROES[key];
  const { scene, animations } = await rig(spec.name);
  shapeClips(animations, key);
  const grip = mountProp(new Group(), spec.props[0]);
  const right = scene.getObjectByName('hand_r');
  const left = scene.getObjectByName('hand_l');
  if (!left || !right) throw Error('Missing hands');
  right.add(grip);
  const palm = new Vector3(-0.032, -0.102, 0.016).applyQuaternion(left.getWorldQuaternion(new Quaternion()).invert());
  const mixer = new AnimationMixer(scene);
  const sample = (name: string, phase: number) => {
    const clip = animations.find((a) => a.name === name);
    if (!clip) throw Error(name);
    const action = mixer.clipAction(clip).play();
    action.paused = true;
    action.time = clip.duration * phase;
    mixer.update(0);
    scene.updateMatrixWorld(true);
    const tip = grip.localToWorld(new Vector3(0, key === 'lichking' ? 1.317 : 1.29, 0));
    const gap = left.localToWorld(palm.clone()).distanceTo(grip.localToWorld(new Vector3(0, -0.196, 0)));
    action.stop();
    return { tip, gap };
  };
  return sample;
}

test('the two-handed slash clears the head, crosses the target and finishes low', async () => {
  const sample = await sword('blademaster');
  for (const name of ['Idle', 'Walk', 'Attack']) {
    for (let i = 0; i <= 80; i++) expect(sample(name, i / 80).gap).toBeLessThan(0.012);
  }
  expect(sample('Attack', 0.28).tip.y).toBeGreaterThan(2.4);
  expect(sample('Attack', 0.4).tip.z).toBeGreaterThan(1.5);
  expect(sample('Attack', 0.5).tip.y).toBeLessThan(0.65);
});
test('the knight trails the point behind the boots without burying it', async () => {
  const sample = await sword('lichking');
  for (let i = 0; i <= 40; i++) {
    const { tip } = sample('Idle', i / 40);
    expect(tip.y).toBeGreaterThan(0);
    expect(tip.y).toBeLessThan(0.06);
    expect(tip.z).toBeLessThan(-0.7);
  }
});
test('the siege beam rises before it drops on contact', async () => {
  const { scene, animations, mesh } = await soldier('ram');
  const clip = animations.find((a) => a.name === 'Attack');
  if (!clip) throw Error('Attack');
  const mixer = new AnimationMixer(scene);
  const action = mixer.clipAction(clip).play();
  action.paused = true;
  const tip = (t: number) => {
    action.time = t * clip.duration;
    mixer.update(0);
    scene.updateMatrixWorld(true);
    const part = mesh.geometry.attributes._part;
    let high = 0;
    for (let i = 0; i < part.count; i++)
      if (part.getX(i) === 6) high = Math.max(high, mesh.getVertexPosition(i, new Vector3()).y);
    return high;
  };
  expect(tip(0.34) - tip(ZOMBIE.hitAt)).toBeGreaterThan(0.58);
});
