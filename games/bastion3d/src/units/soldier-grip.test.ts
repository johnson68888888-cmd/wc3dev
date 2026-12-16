// Check the actual baked hands and rigid accessories, including the last stride before the loop seam.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  AnimationClip,
  AnimationMixer,
  Box3,
  Group,
  LoopOnce,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  SkinnedMesh,
  Vector3,
} from 'three/webgpu';
import { expect, test } from 'vitest';
import { BOSS_GLB } from '../data/boss-glb.ts';
import { GLB_HEROES } from '../data/hero-glb.ts';
import { BOSS_DEF, ZOMBIE } from '../data/zombies.ts';
import { mountProp, shapeClips } from '../heroes/clip-motion.ts';

async function rig(name: string) {
  const file = readFileSync(new URL(`../assets/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'geometry-only', loadMaterial: async () => new MeshBasicMaterial() }));
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(file).buffer, '');
  scene.updateMatrixWorld(true);
  return { scene, animations };
}
test('the king stays grounded and slams at the simulation epicentre', async () => {
  const { scene, animations } = await rig('plague-king');
  const bounds = new Box3().setFromObject(scene);
  const scale = BOSS_GLB.height / (bounds.max.y - bounds.min.y);
  shapeClips(animations, 'king');
  const clip = animations.find((c) => c.name === 'Attack');
  if (!clip) throw Error('Attack');
  const mixer = new AnimationMixer(scene);
  const action = mixer.clipAction(clip).play();
  action.paused = true;
  const sample = (u: number, bone: string) => {
    action.time = clip.duration * u;
    mixer.update(0);
    const joint = scene.getObjectByName(bone);
    if (!joint) throw Error(bone);
    return joint.getWorldPosition(new Vector3()).multiplyScalar(scale);
  };
  for (const side of ['l', 'r']) {
    for (let i = 10; i <= 22; i++) expect(sample(i / 50, `foot_${side}`).y).toBeLessThan(1);
    const wrist = sample(BOSS_DEF.impactAt / BOSS_DEF.attackDur, `hand_${side}`);
    expect(Math.abs(wrist.x)).toBeLessThan(0.7);
    expect(wrist.y).toBeLessThan(0.7);
    expect(wrist.z).toBeCloseTo(BOSS_DEF.reach, 1);
  }
});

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

test('the ranger loads the knees over the same two planted feet at idle and through release', async () => {
  const { scene, animations } = await rig('ranger-unit');
  const mixer = new AnimationMixer(scene);
  const feet = ['FootL', 'FootR', 'LeftToeBase', 'RightToeBase'].map((name) => {
    const bone = scene.getObjectByName(name);
    if (!bone) throw Error(name);
    return bone;
  });
  let stance: Vector3[] | undefined;
  for (const name of ['Idle', 'Attack']) {
    const clip = AnimationClip.findByName(animations, name);
    if (!clip) throw Error(name);
    const action = mixer.clipAction(clip).setLoop(LoopOnce, 1).play();
    action.clampWhenFinished = true;
    for (const time of clip.tracks[0].times) {
      mixer.setTime(time);
      const pose = feet.map((foot) => foot.getWorldPosition(new Vector3()));
      stance ??= pose;
      for (const [i, ankle] of pose.entries()) expect(ankle.distanceTo(stance[i])).toBeLessThan(0.001);
    }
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
    const at = (k: string) => {
      const joint = scene.getObjectByName(k);
      if (!joint) throw Error(k);
      return joint.getWorldPosition(new Vector3());
    };
    const elbow = at('forearm_r');
    const flex = elbow.clone().sub(at('upperarm_r')).angleTo(at('hand_r').sub(elbow));
    const chest = at('chest');
    const feet = [at('foot_l'), at('foot_r')];
    action.stop();
    return { tip, gap, flex, chest, feet };
  };
  return sample;
}

test('the two-handed sweep crosses the target once and keeps both hands on the hilt', async () => {
  const sample = await sword('blademaster');
  for (const name of ['Idle', 'Walk', 'Attack', 'Cast', 'Spin']) {
    for (let i = 0; i <= 80; i++) expect(sample(name, i / 80).gap).toBeLessThan(0.012);
  }
  expect(sample('Attack', 0.28).tip.z).toBeLessThan(-0.45);
  expect(sample('Attack', 0.4).tip.z).toBeGreaterThan(1.5);
  expect(sample('Attack', 0.5).tip.z).toBeLessThan(0.45);
  expect(sample('Cast', 1.34 / 2.6).tip.z).toBeGreaterThan(2.15);
  expect(sample('Cast', 0.35 / 2.6).tip.y).toBeGreaterThan(2.45);
  const load = sample('Attack', 0.28);
  const finish = sample('Attack', 0.46);
  expect(load.chest.y - finish.chest.y).toBeGreaterThan(0.14);
  expect(finish.chest.z - load.chest.z).toBeGreaterThan(0.22);
  const contact = sample('Attack', GLB_HEROES.blademaster.attack.hit / (55 / 30));
  expect(Math.abs(contact.tip.x)).toBeLessThan(0.05);
  expect(contact.tip.z).toBeGreaterThan(2.1);
  expect(load.tip.x).toBeLessThan(-1.6);
  expect(finish.tip.x).toBeGreaterThan(1.6);
  expect(finish.tip.y).toBeGreaterThan(0);
  expect(sample('Attack', 0.37).tip.distanceTo(sample('Attack', 0.41).tip)).toBeGreaterThan(1.9);
  for (let i = 0; i <= 80; i++) {
    const { feet } = sample('Attack', i / 80);
    for (const [j, foot] of feet.entries()) expect(foot.distanceTo(load.feet[j])).toBeLessThan(0.012);
  }
});
test.each(['Idle', 'Walk', 'WalkFast'])(
  'the knight trails the point with a soft, extended elbow during %s',
  async (clip) => {
    const sample = await sword('lichking');
    for (let i = 0; i <= 40; i++) {
      const { tip, flex } = sample(clip, i / 40);
      expect(flex).toBeGreaterThan(0.12);
      expect(flex).toBeLessThan(0.36);
      expect(tip.y).toBeGreaterThan(0);
      expect(tip.y).toBeLessThan(clip === 'Idle' ? 0.06 : 0.11);
      expect(tip.z).toBeLessThan(-0.7);
    }
  },
);
test('the king marches chest out and keeps his gaze level', async () => {
  const { scene, animations } = await rig('plague-king');
  const walk = animations.find((c) => c.name === 'Walk');
  if (!walk) throw Error('Walk');
  const mixer = new AnimationMixer(scene);
  const action = mixer.clipAction(walk).play();
  action.paused = true;
  for (let i = 0; i < 60; i++) {
    action.time = (i / 60) * walk.duration;
    mixer.update(0);
    for (const k of ['chest', 'head']) {
      const bone = scene.getObjectByName(k);
      if (!bone) throw Error(k);
      const axis = new Vector3(0, 1, 0).applyQuaternion(bone.getWorldQuaternion(new Quaternion()));
      expect(Math.abs(axis.z)).toBeLessThan(0.21);
    }
  }
});
test.each(['elite', 'champion'])(
  '%s wears the textured attachments on the correct wrists without ground clipping',
  async (name) => {
    const { scene, animations, mesh } = await soldier(name);
    const { skinIndex, skinWeight, _part } = mesh.geometry.attributes;
    const wrists = new Set<string>();
    const gear: number[] = [];
    for (let i = 0; i < _part.count; i++) {
      if (_part.getX(i) !== 6) continue;
      expect(skinWeight.getX(i)).toBe(1);
      wrists.add(mesh.skeleton.bones[skinIndex.getX(i)].name);
      gear.push(i);
    }
    expect(wrists).toEqual(new Set(name === 'elite' ? ['WristR', 'WristL'] : ['WristR']));
    expect(gear.length).toBeGreaterThan(500);
    const mixer = new AnimationMixer(scene);
    const point = new Vector3();
    for (const clip of animations) {
      const action = mixer.clipAction(clip).play();
      action.paused = true;
      let low = Number.POSITIVE_INFINITY;
      for (let frame = 0; frame <= 80; frame++) {
        action.time = (clip.duration * frame) / 80;
        mixer.update(0);
        scene.updateMatrixWorld(true);
        for (const i of gear) low = Math.min(low, mesh.getVertexPosition(i, point).y);
      }
      expect(low, clip.name).toBeGreaterThan(0);
      action.stop();
    }
  },
);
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
