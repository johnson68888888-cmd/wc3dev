// The guardian holds its guard between swings and follows the knight's attack bones through contact.

import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { INK } from '../data/forge-art.ts';
import { GLB_HEROES, RIG_JOINTS } from '../data/hero-glb.ts';
import { palette } from '../fx/spirit-ink.ts';
import { showSpirit } from '../fx/strike-batch.ts';
import type { ForgePen } from './forge-pen.ts';
import { installGuardian } from './frost-skin.ts';
import { bakeCut, frostSweep } from './frost-sweep.ts';
import type { HeroGlbAnim } from './hero-glb-anim.ts';

const mask = new T.Object3D();
let drive: (weight: number) => void;
const pose = new T.Matrix4();
const offset = new T.Matrix4();

function aim(joint: T.Object3D, next: T.Object3D, x: number, y: number, z: number): void {
  const a = joint.getWorldPosition(new T.Vector3());
  const b = next.getWorldPosition(new T.Vector3());
  if (!joint.parent) throw new Error('Detached arm bone');
  const inv = joint.parent.getWorldQuaternion(new T.Quaternion()).invert();
  const from = b.sub(a).normalize().applyQuaternion(inv);
  const to = new T.Vector3(x, y, z).normalize().applyQuaternion(inv);
  joint.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(from, to));
}

function part(body: T.Object3D, name: string): T.Object3D {
  const bone = body.getObjectByName(name);
  if (!bone) throw new Error(`Missing frost knight joint ${name}`);
  return bone;
}
export function prepareGuardian(key: string, base: T.Object3D, clips: T.AnimationClip[]): void {
  if (key !== 'lichking') return;
  const body = cloneSkinned(base);
  const mixer = new T.AnimationMixer(body);
  const grip = part(body, 'sword-edge');
  const head = part(body, 'head');
  const action = T.AnimationClip.findByName(clips, 'Attack');
  if (!action) throw new Error('Missing knight attack');
  mixer.clipAction(action).play();
  bakeCut(mixer, grip, GLB_HEROES.lichking.attack.hit);
  mixer.stopAllAction();
  const idle = T.AnimationClip.findByName(clips, 'Idle');
  if (!idle) throw new Error('Missing frost knight idle');
  mixer.clipAction(idle).play();
  mixer.update(0.35);
  for (const side of ['l', 'r']) {
    const sign = side === 'r' ? -1 : 1;
    const arm = part(body, `upperarm_${side}`);
    const fore = part(body, `forearm_${side}`);
    aim(arm, fore, 0.72 * sign, -0.84, 0.2);
    aim(fore, part(body, `hand_${side}`), -0.17 * sign, -0.43, 1);
  }
  body.updateMatrixWorld(true);

  const mesh = body.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh;
  installGuardian(mesh, grip);
  const bones = mesh.skeleton.bones.map((b) => ({
    b,
    src: part(base, b.name),
    pos: b.position.clone(),
    rot: b.quaternion.clone(),
  }));
  mixer.stopAllAction();
  mixer.uncacheRoot(body);
  drive = (weight) => {
    for (const link of bones) {
      link.b.position.lerpVectors(link.pos, link.src.position, weight);
      link.b.quaternion.slerpQuaternions(link.rot, link.src.quaternion, weight);
    }
    body.updateMatrixWorld(true);
    for (let i = 0; i < bones.length; i++)
      palette[i].multiplyMatrices(pose, bones[i].b.matrixWorld).multiply(mesh.skeleton.boneInverses[i]);
    palette[RIG_JOINTS].multiplyMatrices(pose, grip.matrixWorld);
    mask.matrixWorld.multiplyMatrices(pose, head.matrixWorld);
  };
}

function iceCrown(p: ForgePen, k: number): void {
  p.place(mask);
  for (let j = -3; j <= 3; j++) {
    const a = j * 0.398;
    const x = Math.sin(a) * 0.147;
    const z = 0.013 + Math.cos(a) * 0.147;
    const h = Math.abs(j) === 0 ? 0.268 : Math.abs(j) === 2 ? 0.216 : 0.147;
    p.ice(x, 0.125, z, x * 0.26, h, z * 0.22, 0.045, k);
    p.glint(x * 1.22, 0.125 + h, z * 1.2, 0.018, INK.frost, k * (0.57 + 0.41 * Math.cos(j + p.time * 2)));
  }
  for (const side of [-1, 1]) p.glint(side * 0.038, 0.082, 0.171, 0.036, INK.frost, k);
}

export function guardian(p: ForgePen, root: T.Object3D, k: number, anim: HeroGlbAnim): void {
  const bob = 0.031 * Math.sin(p.time * 1.59);
  offset.makeScale(2.12, 2.12, 2.12).setPosition(0, bob, -1.04 / root.scale.x);
  pose.multiplyMatrices(root.matrixWorld, offset);
  const weight = anim.w[0][anim.idx.Attack];
  drive(weight);
  showSpirit(k, p.time, weight);
  if (anim.cur === anim.idx.Attack) frostSweep(pose, anim.t[anim.cur] - GLB_HEROES.lichking.attack.hit, k * weight);
  mask.matrixWorldAutoUpdate = false;
  iceCrown(p, k);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 7; j++) veil(p, side, j, k);
  }
}

function veil(p: ForgePen, side: number, j: number, k: number): void {
  const a = side * 0.83 + j * 2.37;
  const phase = a + p.time * (0.94 + 0.19 * Math.cos(a));
  const reach = 0.4 + 0.17 * Math.sin(a * 2.21);
  for (let i = 0; i <= 22; i++) {
    const u = i / 22;
    const wind = Math.sin(phase - u * 6.3);
    const fade = Math.sin(Math.PI * u);
    const x = side * (reach * (1 - u * 0.69) + 0.064 * wind + 0.069 * Math.sin(phase * 1.62 - 8 * u) * fade);
    const y = -0.19 - 0.11 * Math.sin(a) - u * (1.16 + 0.17 * Math.cos(a)) + 0.03 * wind;
    const z = -0.12 + 0.12 * Math.cos(a) - 0.11 * wind - 0.18 * u;
    const r = (j % 4 === 0 ? 0.022 : 0.117) * fade * (1 + 0.3 * Math.cos(phase + u * 11));
    p.row(
      !i,
      x,
      y,
      z,
      r,
      r * 0.19,
      r * Math.sin(a),
      j % 4 === 0 ? INK.frostfire : INK.vapor,
      k * fade * (0.28 + 0.17 * wind),
    );
  }
}
