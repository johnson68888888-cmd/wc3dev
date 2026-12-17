// Freeze the lord's guard pose once, before mounting the knight's weapon. Only the hero root drives its silhouette.

import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { INK } from '../data/forge-art.ts';
import { SPIRIT_TAG } from '../fx/spirit-ink.ts';
import { installSpirit, showSpirit } from '../fx/strike-batch.ts';
import type { ForgePen } from './forge-pen.ts';

const mask = new T.Object3D();
const crown = new T.Matrix4();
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

function bakeBody(o: T.Mesh): void {
  const geom = o.geometry;
  const n = geom.getAttribute('position').count;
  const xyz = new Float32Array(n * 3);
  const rgba = new Float32Array(n * 4);
  const q = new T.Vector3();
  for (let j = 0; j < n; j++) {
    o.getVertexPosition(j, q)
      .applyMatrix4(o.matrixWorld)
      .toArray(xyz, 3 * j);
    const side = T.MathUtils.smoothstep(Math.abs(q.x), 0.2, 0.54);
    const edge = 0.103 * Math.sin(q.x * 23 + q.z * 16) + 0.056 * Math.sin(q.x * 59 - q.y * 9);
    const f = T.MathUtils.smoothstep(q.y + edge + 0.24 * side, 0.66, 1.25);
    const clear = T.MathUtils.smoothstep(Math.abs(q.x) + Math.max(0, q.y - 0.83) * 0.83, 0.13, 0.36);
    rgba[4 * j + 3] = SPIRIT_TAG + f * (0.23 + 0.77 * clear);
  }
  const faces: number[] = [];
  const idx = geom.getIndex();
  for (let i = 0; i < (idx?.count ?? n); i += 3) {
    const a = idx ? idx.getX(i) : i;
    const b = idx ? idx.getX(i + 1) : i + 1;
    const c = idx ? idx.getX(i + 2) : i + 2;
    if (Math.max(rgba[4 * a + 3], rgba[4 * b + 3], rgba[4 * c + 3]) > SPIRIT_TAG) faces.push(a, b, c);
  }
  const surface = new T.BufferGeometry();
  surface.setAttribute('position', new T.BufferAttribute(xyz, 3));
  surface.setIndex(faces);
  surface.computeVertexNormals();
  const normals = surface.getAttribute('normal');
  for (let j = 0; j < n; j++) q.fromBufferAttribute(normals, j).toArray(rgba, 4 * j);
  installSpirit(xyz, rgba, faces);
  surface.dispose();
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
  crown.copy(part(body, 'head').matrixWorld);
  const mesh = body.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh;
  bakeBody(mesh);
  mixer.stopAllAction();
  mixer.uncacheRoot(body);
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

export function guardian(p: ForgePen, root: T.Object3D, k: number): void {
  const bob = 0.031 * Math.sin(p.time * 1.59);
  offset.makeScale(2.12, 2.12, 2.12).setPosition(0, bob, -1.04 / root.scale.x);
  pose.multiplyMatrices(root.matrixWorld, offset);
  showSpirit(pose, k, p.time);
  mask.matrixWorld.multiplyMatrices(pose, crown);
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
