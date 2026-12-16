// Check planted toes and ankles through the actual Idle, Attack and stationary skill curves.

import {
  type AnimationClip,
  AnimationMixer,
  Bone,
  DataUtils,
  type Group,
  LoopOnce,
  SkinnedMesh,
  Vector3,
} from 'three/webgpu';
import { expect, test } from 'vitest';
import { bakeSkin } from '../render/skin-palette.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { loadTestRig } from './rig-fixture.ts';

const actors = [
  'ranger-unit',
  'sniper',
  'guardsman',
  'firebearer',
  'ranger',
  'iron-guard',
  'blademaster',
  'frost-knight',
  'ghoul',
  'walker-a',
  'walker-b',
  'runner',
  'fatty',
  'bloat',
  'ram',
  'elite',
  'champion',
  'camp-leader',
  'plague-king',
];
const steps: Record<string, string> = {
  guardsman: 'Right',
  firebearer: 'Left',
  runner: 'Right',
  elite: 'Left',
  'iron-guard': 'Right',
  'frost-knight': 'Left',
};
function feet(scene: Group) {
  const hero = scene.getObjectByName('pelvis') !== undefined;
  return ['Left', 'Right'].map((side) => {
    const foot = hero ? `foot_${side[0].toLowerCase()}` : `Foot${side[0]}`;
    const toe = `${(hero ? 'mixamorig' : '') + side}ToeBase`;
    const joints = [foot, toe].map((key) => {
      const bone = scene.getObjectByName(key);
      if (!(bone instanceof Bone)) throw Error(`Missing ${key}`);
      return bone;
    });
    return { side, joints };
  });
}
// Match rowReader: two linearly filtered RGBA16F texels for each affine row, not a joint slerp.
function palette(scene: Group, animations: AnimationClip[], legs: ReturnType<typeof feet>) {
  const mesh = scene.children[0];
  if (!(mesh instanceof SkinnedMesh)) throw Error('Missing palette skin');
  const skin = mesh.skeleton;
  const joints = legs.flatMap((leg) =>
    leg.joints.map((b) => {
      const index = skin.bones.indexOf(b);
      const point = new Vector3().setFromMatrixPosition(skin.boneInverses[index].clone().invert());
      return { index, point };
    }),
  );
  const tex = bakeSkin(scene, skin, animations);
  const data = tex.image.data as Uint16Array;
  tex.dispose();
  return (clip: AnimationClip, t: number) => {
    const mode = clip.name === 'Idle' ? ANIM.idle : ANIM.attack;
    const k = Math.min(39, Math.floor(t * 40));
    const f = t * 40 - k;
    return joints.map(({ index, point }) => {
      const row = (j: number) => {
        const base = 4 * (k + 41 * (3 * (mode * skin.bones.length + index) + j));
        const m = (c: number) =>
          DataUtils.fromHalfFloat(data[base + c]) * (1 - f) + DataUtils.fromHalfFloat(data[base + c + 4]) * f;
        return m(0) * point.x + m(1) * point.y + m(2) * point.z + m(3);
      };
      return new Vector3(row(0), row(1), row(2));
    });
  };
}
function readFeet(scene: Group, animations: AnimationClip[], legs: ReturnType<typeof feet>, mixer: AnimationMixer) {
  if (scene.getObjectByName('Pelvis')) return palette(scene, animations, legs);
  return (clip: AnimationClip, t: number) => {
    mixer.setTime(clip.duration * t);
    return legs.flatMap((l) => l.joints.map((b) => b.getWorldPosition(new Vector3())));
  };
}
function isSwing(side: string, step: string | undefined, j: number): boolean {
  return side === step && j > 0 && j < 120;
}
test.each(actors)('%s keeps its support foot planted and recovers its stance', async (name) => {
  const { scene, animations } = await loadTestRig(name);
  const mixer = new AnimationMixer(scene);
  const legs = feet(scene);
  const sample = readFeet(scene, animations, legs, mixer);
  const clips = animations.filter((c) => ['Idle', 'Attack', 'Cast', 'Spin', 'Slam', 'Roar'].includes(c.name));
  expect(clips[0].name).toBe('Idle');
  let rest: Vector3[] | undefined;
  for (const clip of clips) {
    const a = mixer.clipAction(clip).setLoop(LoopOnce, 1).play();
    a.clampWhenFinished = true;
    const step = ['Attack', 'Slam'].includes(clip.name) ? steps[name] : undefined;
    let drift = 0;
    let lift = 0;
    for (let j = 0; j <= 120; j++) {
      const pose = sample(clip, j / 120);
      rest ??= pose;
      for (const [i, v] of pose.entries()) {
        if (isSwing(legs[i >> 1].side, step, j)) lift = Math.max(lift, v.y - rest[i].y);
        else drift = Math.max(drift, v.distanceTo(rest[i]));
      }
    }
    expect(drift, clip.name).toBeLessThan(scene.getObjectByName('Pelvis') ? 0.001 : 0.009);
    if (step) expect(lift, clip.name).toBeGreaterThan(0.07);
    a.stop();
  }
});
