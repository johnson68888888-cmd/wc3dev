// Append the knight's original skin and mounted sword to the existing stroke mesh once at load.
import * as T from 'three/webgpu';
import { RIG_JOINTS } from '../data/hero-glb.ts';
import { SPIRIT_TAG } from '../fx/spirit-ink.ts';
import { installSpirit } from '../fx/strike-batch.ts';

function addFaces(g: T.BufferGeometry, start: number, rgba: Float32Array, faces: number[]): void {
  const idx = g.getIndex();
  for (let j = 0; j < (idx?.count ?? g.getAttribute('position').count); j += 3) {
    const a = start + (idx ? idx.getX(j) : j);
    const b = start + (idx ? idx.getX(j + 1) : j + 1);
    const c = start + (idx ? idx.getX(j + 2) : j + 2);
    if (Math.max(rgba[4 * a + 3], rgba[4 * b + 3], rgba[4 * c + 3]) > SPIRIT_TAG) faces.push(a, b, c);
  }
}
export function installGuardian(body: T.SkinnedMesh, grip: T.Object3D): void {
  const sword = grip.getObjectByProperty('isMesh', true) as T.Mesh;
  const n = body.geometry.getAttribute('position').count;
  const total = n + sword.geometry.getAttribute('position').count;
  const xyz = new Float32Array(total * 3);
  const rgba = new Float32Array(total * 4);
  const joints = new Float32Array(total * 4);
  const q = new T.Vector3();
  const faces: number[] = [];
  const blade = new T.Matrix4().copy(grip.matrixWorld).invert().multiply(sword.matrixWorld);
  for (const mesh of [body, sword]) {
    const g = mesh.geometry;
    const isBlade = mesh === sword;
    const start = isBlade ? n : 0;
    const transform = isBlade ? blade : body.bindMatrix;
    const normal = new T.Matrix3().getNormalMatrix(transform);
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const weights = g.getAttribute('skinWeight');
    const index = g.getAttribute('skinIndex');
    for (let j = 0; j < pos.count; j++) {
      const i = start + j;
      q.fromBufferAttribute(pos, j)
        .applyMatrix4(transform)
        .toArray(xyz, 3 * i);
      q.fromBufferAttribute(norm, j)
        .applyNormalMatrix(normal)
        .toArray(rgba, 4 * i);
      if (isBlade) {
        joints[4 * i] = RIG_JOINTS + 0.5;
        rgba[4 * i + 3] = SPIRIT_TAG + 1;
        continue;
      }
      for (let b = 0; b < 4; b++) joints[4 * i + b] = index.getComponent(j, b) + 0.5 * weights.getComponent(j, b);
      body.getVertexPosition(j, q).applyMatrix4(body.matrixWorld);
      const side = T.MathUtils.smoothstep(Math.abs(q.x), 0.2, 0.54);
      const edge = 0.103 * Math.sin(q.x * 23 + q.z * 16) + 0.056 * Math.sin(q.x * 59 - q.y * 9);
      const fade = T.MathUtils.smoothstep(q.y + edge + 0.24 * side, 0.66, 1.25);
      const clear = T.MathUtils.smoothstep(Math.abs(q.x) + Math.max(0, q.y - 0.83) * 0.83, 0.13, 0.36);
      rgba[4 * i + 3] = SPIRIT_TAG + fade * (0.23 + 0.77 * clear);
    }
    addFaces(g, start, rgba, faces);
  }
  installSpirit(xyz, rgba, joints, faces);
}
