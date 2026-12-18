// Check the shipped interleaved Tripo mesh against the binding masks and the old near triangle budget.
import { readFileSync } from 'node:fs';
import { evalBlendedPoint, FIG_PIV, zeroPose } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { describe, expect, test } from 'vitest';

import { ZTYPE } from '../data/zombies.ts';
import { firebearerGeo } from '../units/firebearer-model.ts';
import { guardsmanGeo } from '../units/guardsman-model.ts';
import { rangerGeo, sniperGeo } from '../units/soldier-models.ts';
import { ZGEO } from './crowd-models.ts';
import { FPIV } from './fatty-model.ts';

function readModel(file: string) {
  const bytes = readFileSync(new URL(`../assets/models/${file}`, import.meta.url));
  const end = 20 + bytes.readUInt32LE(12);
  const glb = JSON.parse(bytes.subarray(20, end).toString()) as {
    meshes: { primitives: { indices: number; attributes: Record<string, number> }[] }[];
    bufferViews: { byteOffset?: number; byteStride?: number }[];
    accessors: {
      count: number;
      componentType: number;
      normalized?: boolean;
      bufferView: number;
      byteOffset?: number;
    }[];
    images: unknown[];
    scenes: { nodes: number[] }[];
    skins: { joints: number[]; inverseBindMatrices: number }[];
    nodes: { name: string; skin?: number; scale?: number[] }[];
    animations: {
      name: string;
      samplers: { input: number; output: number }[];
      channels: { sampler: number; target: { node: number; path: string } }[];
    }[];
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

// Extreme symmetric lift independent of the animation chosen for each variant.
const heavyLift = { armUp: -2.85, elbowUp: -0.45, leanUp: -0.34 };
const swipeLift = { armUp: -2.5, elbowUp: -1.4, leanUp: -0.25 };
describe.each([
  { file: 'fatty.glb', type: ZTYPE.fat, piv: FPIV, attack: heavyLift },
  { file: 'walker-a.glb', type: ZTYPE.walker, piv: FIG_PIV, attack: swipeLift },
])('$file', ({ file, type, piv, attack: H }) => {
  const { glb, index, count, floats, bytes, end } = readModel(file);
  test('one textured near mesh fits the previous near budget', () => {
    expect(glb.images).toHaveLength(2);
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

const actors = [
  ['ranger-unit', rangerGeo],
  ['sniper', sniperGeo],
  ['guardsman', guardsmanGeo],
  ['firebearer', firebearerGeo],
  ['walker-b', ZGEO[0][1].hi],
  ['camp-leader', ZGEO[0][2].hi],
  ['bloat', ZGEO[0][3].hi],
  ['ram', ZGEO[0][4].hi],
  ['runner', ZGEO[1][0].hi],
  ['elite', ZGEO[1][1].hi],
  ['camp-leader', ZGEO[2][1].hi],
  ['champion', ZGEO[2][2].hi],
] as const;
test.each(actors)('%s keeps its near budget, rig and rigid attachments', (name, geo) => {
  const { glb, index, count, floats } = readModel(`${name}.glb`);
  expect(glb.images).toHaveLength(2);
  expect(glb.meshes[0].primitives).toHaveLength(1);
  expect(index.count).toBeLessThanOrEqual(geo.getIndex()?.count ?? 0);
  const part = floats('_PART');
  const blend = floats('_BLEND');
  const rigid = new Set<number>();
  let invalid = 0;
  for (let i = 0; i < count; i++) {
    const a = part(i);
    const b = blend(i);
    const weight = blend(i, 1);
    if (
      !Number.isInteger(a) ||
      !Number.isInteger(b) ||
      a < 0 ||
      b < 0 ||
      a > 10 ||
      b > 10 ||
      !(weight >= 0 && weight <= 1)
    )
      invalid++;
    if (a === b && weight === 0 && a !== 0) rigid.add(a);
  }
  expect(invalid).toBe(0);
  const armed = ['ranger-unit', 'sniper', 'guardsman', 'firebearer', 'ram', 'elite', 'champion'].includes(name);
  expect(rigid.has(6)).toBe(armed);
  expect(rigid.has(7)).toBe(name === 'guardsman');
});
test('wyrm keeps its animated node and triangle budget', () => {
  const { glb, index } = readModel('frost-wyrm.glb');
  expect(glb).toMatchObject({
    nodes: expect.arrayContaining([
      expect.objectContaining({ name: 'lod0', skin: 0 }),
      expect.objectContaining({ name: 'Mouth' }),
    ]),
  });
  expect(index.count).toBeLessThanOrEqual(30000);
});

function verifyWeights(file: string) {
  const { glb, bytes, count, end } = readModel(file);
  const attrs = glb.meshes[0].primitives[0].attributes;
  const joint = glb.accessors[attrs.JOINTS_0];
  const weight = glb.accessors[attrs.WEIGHTS_0];
  expect(joint).toMatchObject({ componentType: 5121, count });
  expect(weight).toMatchObject({ componentType: 5123, normalized: true, count });
  const offset = (a: typeof joint, i: number) => {
    const view = glb.bufferViews[a.bufferView];
    return end + 8 + (view.byteOffset ?? 0) + (a.byteOffset ?? 0) + i * (view.byteStride ?? 0);
  };
  const joints = glb.skins[0].joints;
  const used = new Set<string>();
  let bad = 0;
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let c = 0; c < 4; c++) {
      const j = bytes.readUInt8(offset(joint, i) + c);
      const w = bytes.readUInt16LE(offset(weight, i) + 2 * c);
      if (j >= joints.length) bad++;
      else if (w) used.add(glb.nodes[joints[j]].name);
      sum += w;
    }
    if (sum !== 65535) bad++;
  }
  expect(bad).toBe(0);
  return used;
}
const shipped = [...new Set([...actors.map(([name]) => name), 'walker-a', 'fatty', 'frost-wyrm'])];
test.each(shipped.filter((name) => name !== 'frost-wyrm'))('%s binds directly in palette space', (name) => {
  const { glb } = readModel(`${name}.glb`);
  const joints = glb.skins[0].joints;
  const pelvis = joints.find((j) => glb.nodes[j].name === 'Pelvis');
  // An FBX centimetre wrapper gets applied twice when Skeleton.pose restores world-space inverse binds.
  expect(glb.scenes[0].nodes).toEqual([0, pelvis]);
  for (const i of [0, ...joints]) {
    for (const s of glb.nodes[i].scale ?? []) expect(s).toBeCloseTo(1, 5);
  }
  for (const a of glb.animations) {
    expect(a.channels.every((c) => c.target.path === 'rotation' || c.target.path === 'translation')).toBe(true);
    expect(a.channels.filter((c) => c.target.path === 'translation').map((c) => c.target.node)).toEqual([pelvis]);
  }
});
test.each(shipped)('%s has a native skin with complete weights and sampled clips', (name) => {
  const file = `${name}.glb`;
  const { glb } = readModel(file);
  const dragon = name === 'frost-wyrm';
  const skin = glb.skins[0];
  expect(glb.nodes[0].skin).toBe(0);
  expect(glb.accessors[skin.inverseBindMatrices].count).toBe(skin.joints.length);
  expect(new Set(skin.joints).size).toBe(skin.joints.length);
  const used = verifyWeights(file);
  const sockets = ['Root', 'Mouth', 'GripL', 'GripR'];
  expect(skin.joints.map((j) => glb.nodes[j].name).filter((n) => !sockets.includes(n) && !used.has(n))).toEqual([]);
  const needed = dragon
    ? ['Jaw', 'Neck', 'WingL', 'WingR', 'Tail7']
    : ['Pelvis', 'Spine', 'Chest', 'Head', 'WristR', 'WristL', 'FootL', 'FootR'];
  for (const key of needed) expect(used.has(key), key).toBe(true);
  const names = dragon ? ['Hover', 'Fly', 'Breath'] : ['Idle', 'Walk', 'Attack', 'Die'];
  expect(glb.animations.map((a) => a.name)).toEqual(names);
  for (const a of glb.animations) {
    const counts = a.samplers.flatMap((s) => [glb.accessors[s.input].count, glb.accessors[s.output].count]);
    expect(new Set(counts)).toEqual(new Set([41]));
    expect(a.channels.every((c) => skin.joints.includes(c.target.node))).toBe(true);
  }
});
test.each(shipped)('%s holds its loop seam and keeps the fallen body on the ground', (name) => {
  const model = readModel(`${name}.glb`);
  for (const clip of model.glb.animations) checkLoop(model, clip);
});
type Model = ReturnType<typeof readModel>;
function checkLoop({ bytes, end, glb }: Model, clip: Model['glb']['animations'][number]): void {
  let maxGap = 0;
  for (const ch of clip.channels) {
    const acc = glb.accessors[clip.samplers[ch.sampler].output];
    const size = ch.target.path === 'rotation' ? 4 : 3;
    const view = glb.bufferViews[acc.bufferView];
    const base = end + 8 + (acc.byteOffset ?? 0) + (view.byteOffset ?? 0);
    const val = (i: number, k: number) => bytes.readFloatLE(base + i * (view.byteStride ?? size * 4) + k * 4);
    if (size === 4) checkRotations(acc.count, val);
    if (clip.name === 'Die') {
      if (glb.nodes[ch.target.node].name === 'Root' && ch.target.path === 'translation')
        expect(val(acc.count - 1, 1)).toBeGreaterThan(0);
      continue;
    }
    for (let j = 0; j < size; j++) maxGap = Math.max(maxGap, Math.abs(val(0, j) - val(acc.count - 1, j)));
  }
  expect(maxGap).toBeLessThan(0.00001);
}
function checkRotations(count: number, value: (i: number, k: number) => number): void {
  let drift = 0;
  let minDot = 1;
  for (let i = 0; i < count; i++) {
    let dot = 0;
    let length = 0;
    for (let k = 0; k < 4; k++) {
      const q = value(i, k);
      length += q * q;
      if (i) dot += q * value(i - 1, k);
    }
    drift = Math.max(drift, Math.abs(1 - length));
    if (i) minDot = Math.min(minDot, dot);
  }
  expect(drift).toBeLessThan(1e-5);
  // A turn greater than 45 degrees in one palette interval reads as a pop at normal speed.
  expect(minDot).toBeGreaterThan(Math.cos(Math.PI / 8));
}

test.each([
  ['mortar', 12500],
  ['witch', 6000],
  ['priest', 11500],
  ['breaker', 6500],
  ['spitter', 6000],
] as const)('%s siege rig has four motions within budget', (key, cap) => {
  const file = `${key}.glb`;
  const model = readModel(file);
  expect(model.index.count).toBeLessThanOrEqual(3 * cap);
  expect(model.glb.images).toHaveLength(2);
  const skin = model.glb.skins[0];
  expect(skin.joints).toHaveLength(65);
  const used = verifyWeights(file);
  for (const name of ['Head', 'Chest', 'FootR', 'FootL', 'WristL', 'WristR']) expect(used.has(name), name).toBe(true);
  if (key === 'priest') {
    const ranger = readModel('ranger-unit.glb').glb;
    const keys = skin.joints.map((j) => model.glb.nodes[j].name);
    for (const j of ranger.skins[0].joints) expect(keys).toContain(ranger.nodes[j].name);
    expect(used.has('GripR')).toBe(true);
  }
  expect(model.glb.animations.map((a) => a.name)).toEqual(['Idle', 'Walk', 'Attack', 'Die']);
  for (const clip of model.glb.animations) {
    checkLoop(model, clip);
    for (const channel of clip.channels) {
      expect(skin.joints).toContain(channel.target.node);
      expect(model.glb.accessors[clip.samplers[channel.sampler].output].count).toBe(41);
    }
  }
});
