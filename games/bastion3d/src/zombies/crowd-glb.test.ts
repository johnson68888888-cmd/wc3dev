// Check the shipped interleaved Tripo mesh against the actual GPU rig and the old near triangle budget.
import { readFileSync } from 'node:fs';
import { evalBlendedPoint, FIG_PIV, zeroPose } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { describe, expect, test } from 'vitest';
import { ZOMBIE_HEAVY_SLAM, ZOMBIE_SWIPE } from '../data/zombie-pose.ts';
import { ZTYPE } from '../data/zombies.ts';
import { ZGEO } from './crowd-models.ts';
import { FPIV } from './fatty-model.ts';

function readModel(file: string) {
  const bytes = readFileSync(new URL(`../assets/models/${file}`, import.meta.url));
  const end = 20 + bytes.readUInt32LE(12);
  const glb = JSON.parse(bytes.subarray(20, end).toString()) as {
    meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[];
    bufferViews: { byteOffset?: number; byteStride?: number }[];
    accessors: { count: number; componentType: number; bufferView: number; byteOffset?: number }[];
    images: unknown[];
  };
  const primitive = glb.meshes[0].primitives[0];
  const index = glb.accessors[primitive.indices];
  const count = glb.accessors[primitive.attributes.POSITION].count;
  function floats(key: string) {
    const attr = glb.accessors[primitive.attributes[key]];
    const view = glb.bufferViews[attr.bufferView];
    expect(attr.componentType).toBe(5126);
    expect(attr.count).toBe(count);
    const base = end + 8 + (view.byteOffset ?? 0) + (attr.byteOffset ?? 0);
    return (i: number, c = 0) => bytes.readFloatLE(base + i * (view.byteStride ?? 0) + c * 4);
  }

  return { glb, index, count, floats, bytes, end };
}

describe.each([
  { file: 'fatty.glb', type: ZTYPE.fat, piv: FPIV, attack: ZOMBIE_HEAVY_SLAM },
  { file: 'walker-a.glb', type: ZTYPE.walker, piv: FIG_PIV, attack: ZOMBIE_SWIPE },
])('$file', ({ file, type, piv, attack: H }) => {
  const { glb, index, count, floats, bytes, end } = readModel(file);
  test('one textured near mesh fits the previous near budget', () => {
    expect(glb.images).toHaveLength(1);
    expect(index.count).toBeLessThanOrEqual(ZGEO[type][0].hi.getIndex()?.count ?? 0);
    for (const key of ['NORMAL', 'TEXCOORD_0']) floats(key);
  });

  test('the largest triangle uses less than one percent of the atlas', () => {
    const uv = floats('TEXCOORD_0');
    const offset = end + 8 + (glb.bufferViews[index.bufferView].byteOffset ?? 0) + (index.byteOffset ?? 0);
    const at = (i: number) => bytes.readUInt16LE(offset + 2 * i);
    let largest = 0;
    for (let i = 0; i < index.count; i += 3) {
      const a = at(i);
      const b = at(i + 1);
      const c = at(i + 2);
      const cross = (uv(b) - uv(a)) * (uv(c, 1) - uv(a, 1)) - (uv(c) - uv(a)) * (uv(b, 1) - uv(a, 1));
      largest = Math.max(largest, Math.abs(cross) / 2);
    }
    expect(largest).toBeLessThan(0.01);
  });

  test('raising the arms cannot stretch a triangle from the belly to the hands', () => {
    const pose = zeroPose({ armL: H.armUp, armR: H.armUp, elbowL: H.elbowUp, elbowR: H.elbowUp, lean: H.leanUp });
    const p = floats('POSITION');
    const a = floats('_PART');
    const b = floats('_BLEND');
    const points: Vec3[] = [];
    for (let i = 0; i < count; i++) {
      points.push(evalBlendedPoint(pose, piv, a(i), b(i), b(i, 1), [p(i), p(i, 1), p(i, 2)]));
    }
    expect(index.componentType).toBe(5123);
    const offset = end + 8 + (glb.bufferViews[index.bufferView].byteOffset ?? 0) + (index.byteOffset ?? 0);
    const at = (i: number) => points[bytes.readUInt16LE(offset + 2 * i)];
    let longest = 0;
    for (let i = 0; i < index.count; i++) {
      const u = at(i);
      const v = at(i % 3 === 2 ? i - 2 : i + 1);
      longest = Math.max(longest, Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]));
    }
    expect(longest).toBeLessThan(piv[2][0]);
  });
});
