// Binary save packer tests: round-trips a full Save with TypedArrays, Infinity orders, and exact stateHash equality.
import { expect, test } from 'vitest';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { uAttack } from '../units/unit-orders.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { zId, zSpawn } from '../zombies/zombies.ts';
import { loadGame, saveGame } from './save.ts';
import { packBinary, unpackBinary } from './save-pack.ts';
import { stateHash } from './state-hash.ts';

test('packBinary / unpackBinary round-trips a full Save including TypedArrays and Infinity order coords', () => {
  freshGame(true);
  const s = uSpawn('ranger', 4, 4);
  zSpawn(ZTYPE.walker, 12, 4, true);
  uAttack([s], zId(0)); // sets s.order.x = s.order.z = Infinity
  runSim(0.5);
  const beforeHash = stateHash();
  const save = saveGame();
  const bytes = packBinary(save);
  expect(bytes.byteLength).toBeGreaterThan(1000);
  const restored = unpackBinary<typeof save>(bytes);
  expect(restored).toBeDefined();
  expect(restored?.flow).not.toHaveProperty('dist');
  expect(restored?.grid.rot).toBeInstanceOf(Float32Array);
  expect(restored?.grid.block).toBeInstanceOf(Uint8Array);
  expect(restored?.grid.cut).toBeInstanceOf(Uint16Array);
  expect(restored?.run).toBeInstanceOf(Float64Array);
  freshGame(true);
  loadGame(restored as typeof save, { owned: true });
  expect(stateHash()).toBe(beforeHash);
  expect(SOL.some((u) => u.alive)).toBe(true);
});

test('a cleared aim keeps its place when a hunter retargets after loading', () => {
  const cast = { cooldown: 1, mark: undefined as number | undefined, aim: [2, 4] };
  const values = [cast, { seen: cast, events: [undefined, null, cast] }];
  const saved = unpackBinary<typeof values>(packBinary(values));
  expect(saved).toStrictEqual(values);
  const target = saved?.[0];
  if (!target || !('mark' in target)) throw new Error('Missing target slot');
  target.mark = cast.mark = 42;
  expect(Object.keys(target)).toEqual(Object.keys(cast));
  expect(JSON.stringify(saved)).toBe(JSON.stringify(values));
});

test('binary saves preserve both signs of zero in orientations and all special numbers', () => {
  const values = { yaw: -0, target: [+0, -0, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY] };
  expect(unpackBinary(packBinary(values))).toStrictEqual(values);
});

test('a shared hit set, map keys and typed records keep their identity after a round trip', () => {
  const key = { n: -0, scales: new Float32Array([1, 2]) };
  const struck = new Set([key]);
  const byKey = new Map([[key, struck]]);
  const one = { key, struck, byKey };
  const data = [one, { key: { ...key }, struck, byKey }];
  const rows = unpackBinary<typeof data>(packBinary(data));
  if (!rows) throw Error('Expected packed moves');
  const [a, b] = rows;
  expect(a.key).not.toBe(b.key);
  expect(a.key.scales).toBe(b.key.scales);
  expect(a.byKey).toBe(b.byKey);
  expect(a.byKey.get(a.key)).toBe(b.struck);
  expect(a.struck.delete(a.key)).toBe(true);
  expect(b.struck.size).toBe(0);
});

test('unpackBinary rejects missing and circular references', () => {
  for (const ref of [0, 1, 2, -1, 0.5]) expect(unpackBinary(packBinary([{ __ref: ref }]))).toBeUndefined();
});

test('unpackBinary rejects empty or corrupt buffers cleanly', () => {
  expect(unpackBinary(new Uint8Array(0))).toBeUndefined();
  expect(unpackBinary(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]))).toBeUndefined();
});

test('binary views respect slice bounds, alignment and valid metadata', () => {
  const packed = packBinary({ v: new Int32Array([1, 2]) });
  const storage = new Uint8Array(packed.length + 10);
  storage.set(packed, 1);
  const exact = storage.subarray(1, 1 + packed.length);
  expect(unpackBinary(exact)).toEqual({ v: new Int32Array([1, 2]) });
  expect(unpackBinary(exact.subarray(0, -1))).toBeUndefined();
  for (const [a, b] of [
    ['"o":0', '"o":1'],
    ['"n":2', '"n":9'],
    ['"__ta":4', '"__ta":9'],
    ['{', '!'],
  ]) {
    const copy = packed.slice();
    const json = new TextDecoder().decode(copy.subarray(8, -8));
    expect(json).toContain(a);
    copy.set(new TextEncoder().encode(json.replace(a, b)), 8);
    expect(unpackBinary(copy)).toBeUndefined();
  }
  new DataView(packed.buffer).setUint32(4, 0xffffffff, true);
  expect(unpackBinary(packed)).toBeUndefined();
});
