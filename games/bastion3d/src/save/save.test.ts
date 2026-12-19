// Save / load: a loaded game continues step for step like the original (same full snapshot), and survives cloning.

import type { SaveSlots } from '@wc3dev/core';
import { expect, test, vi } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { ZTYPE } from '../data/zombies.ts';
import { command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { P } from '../units/projectiles.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { Z, ZS, type ZType, zSpawn } from '../zombies/zombies.ts';
import { loadGame, type Save, saveGame } from './save.ts';
import {
  clearSlot,
  LEGACY_KEY,
  metaKey,
  migrateLegacy,
  newestSlot,
  type SaveMeta,
  slotKey,
  slotMeta,
  writeSlot,
} from './save-meta.ts';
import { stateHash } from './state-hash.ts';

/** step number at `t` seconds of game time */
const at = (t: number): number => t * SIM_HZ;
const SAVE_AT = at(25);
const END = at(40);

/** The scripted player and spawns at step `step`. */
function script(step: number): void {
  if (step === 0) {
    command({ t: 'build', key: 'tower', x: 7, z: 7 });
    command({ t: 'order', kind: 'attack', ids: SOL.map((s) => s.id), x: 14, z: -10 });
    for (let k = 0; k < 12; k++) zSpawn(ZTYPE.walker, 18 + k * 0.7, 12, true);
  }
  if (step === at(15)) command({ t: 'callWave' });
  // shots in flight at save
  if (step === at(24)) for (let k = 0; k < 10; k++) zSpawn((k % 3) as ZType, 20 + k * 0.5, 8, true);
}

/** Runs the scripted game to `end`; calls `save` once, at the first step from SAVE_AT with a shot in flight. */
function stepTo(end: number, save?: (s: Save) => void): void {
  let onSave = save;
  while (G.step < end) {
    script(G.step);
    simStep(1 / SIM_HZ);
    EV.clear();
    if (onSave && G.step >= SAVE_AT && P.n) {
      onSave(saveGame());
      onSave = undefined;
    }
  }
}

test('a new or loaded game counts its own zombies before its first step', () => {
  newGame(1, 5);
  simStep(1 / SIM_HZ);
  const first = { ...ZS, byType: [...ZS.byType] };
  const save = saveGame();
  for (let k = 0; k < 12; k++) zSpawn(ZTYPE.walker, 18 + k * 0.7, 12, true);
  simStep(1 / SIM_HZ);
  expect(ZS.live).toBe(first.live + 12);
  loadGame(save);
  expect(ZS).toEqual(first);
  ZS.live = -1;
  newGame(1, 5);
  expect(ZS).toEqual(first);
});

test('a loaded save continues exactly like the uninterrupted game', () => {
  let save: Save | undefined;
  let hashAtSave = '';
  newGame(1, 5);
  stepTo(END, (s) => {
    save = s;
    hashAtSave = stateHash();
  });
  const uninterrupted = saveGame();
  const s = save as Save;
  expect(s.g.spawnQ.length).toBeGreaterThan(0);
  expect(s.projs.n).toBeGreaterThan(0);

  newGame(2, 99); // a different game in between: other layout, flow field, soldier ids
  placeBuilding('tower', -9, -9, true);
  for (let k = 0; k < 3; k++) uSpawn('sniper', k, 3);
  for (let i = 0; i < at(5); i++) simStep(1 / SIM_HZ);
  EV.clear();
  loadGame(structuredClone(s), { owned: true }); // fresh data, as quickLoad reads it
  expect(stateHash()).toBe(hashAtSave);
  expect(P.n).toBe(s.projs.n);
  stepTo(END);
  expect(saveGame()).toEqual(uninterrupted); // every saved field, not just the hashed ones
});

test('a save keeps the command history and rejects other versions', () => {
  newGame(1, 5);
  stepTo(SAVE_AT);
  const s = saveGame();
  expect(s.log.map((r) => r.cmd.t)).toEqual(['build', 'order', 'callWave']);
  expect(() => loadGame({ ...s, v: s.v + 1 })).toThrow(/version/);
});

test('loading without owned leaves the save reusable', () => {
  newGame(1, 5);
  stepTo(SAVE_AT);
  const s = saveGame();
  const copy = structuredClone(s);
  loadGame(s);
  for (let i = 0; i < at(2); i++) simStep(1 / SIM_HZ);
  expect(s).toEqual(copy);
});

test('a new game after playing equals a new game in a fresh process (no leaks across restarts)', () => {
  newGame(1, 7);
  const fresh = saveGame();
  newGame(1, 5);
  stepTo(END);
  newGame(1, 7);
  expect(saveGame()).toEqual(fresh);
});

function fakeSlots<T>(db: Map<string, T>): SaveSlots<T> {
  const read = async (k: string) => {
    const save = db.get(k);
    return save === undefined ? { problem: 'none' as const, detail: '' } : { save };
  };
  return {
    put: async (k, v) => {
      db.set(k, v);
      return null;
    },
    read,
    get: async (k) => db.get(k),
    remove: async (k) => void db.delete(k),
  };
}

test('slot meta records what the list shows; the newest slot wins; clearing empties both records', async () => {
  newGame(1.5, 5);
  stepTo(SAVE_AT);
  const s = saveGame();
  const meta = slotMeta(s, 1000);
  expect(meta).toEqual({
    v: s.v,
    time: 1000,
    wave: G.wave,
    map: '中图·温带',
    difficulty: '困难',
    heroLevel: G.hero.level,
  });
  const a = new Map<string, Save>();
  const m = new Map<string, SaveMeta>();
  const [saves, metas] = [fakeSlots(a), fakeSlots(m)];
  expect(await writeSlot(saves, metas, 2, s, 1000)).toBeNull();
  expect(await writeSlot(saves, metas, 0, s, 5000)).toBeNull();
  expect(m.get(metaKey(2))).toEqual(meta);
  expect(newestSlot([m.get(metaKey(0)), undefined, m.get(metaKey(2))])).toBe(0);
  expect(newestSlot([undefined, undefined])).toBe(-1);
  await clearSlot(saves, metas, 0);
  expect([a.has(slotKey(0)), m.has(metaKey(0))]).toEqual([false, false]);
});

test('a save under the old single key moves into slot 0 with its meta; an existing slot 0 is kept', async () => {
  newGame(1, 5);
  const s = saveGame();
  const a = new Map<string, Save>([[LEGACY_KEY, s]]);
  const m = new Map<string, SaveMeta>();
  await migrateLegacy(fakeSlots(a), fakeSlots(m));
  expect([...a.keys()]).toEqual([slotKey(0)]);
  expect(m.get(metaKey(0))).toEqual(slotMeta(s, 0));
  const newer = { ...s, g: { ...s.g, wave: 7 } };
  a.set(LEGACY_KEY, newer);
  await migrateLegacy(fakeSlots(a), fakeSlots(m));
  expect([...a.keys()]).toEqual([slotKey(0)]);
  expect(a.get(slotKey(0))?.g.wave).toBe(s.g.wave);
});

test('a save keeps the autocast flags and the state hash sees them', () => {
  newGame(1, 5);
  G.hero.auto.pierce = true;
  const h = stateHash();
  loadGame(saveGame());
  expect(G.hero.auto.pierce).toBe(true);
  expect(stateHash()).toBe(h);
  G.hero.auto.pierce = false;
  expect(stateHash()).not.toBe(h);
});

test('saveGame copies each zombie / projectile column once and the copies never alias the live columns', () => {
  newGame(1, 5);
  stepTo(SAVE_AT);
  expect(Z.n).toBeGreaterThan(0);
  const live = new Set<unknown>([...Object.values(Z), ...Object.values(P)].filter((v) => ArrayBuffer.isView(v)));
  const columns = Object.keys(Z.save().cols).length + Object.keys(P.save().cols).length;
  const proto = Object.getPrototypeOf(Uint8Array.prototype) as { slice: (...a: unknown[]) => unknown };
  const slice = vi.spyOn(proto, 'slice');
  const clone = vi.spyOn(globalThis, 'structuredClone');
  let s: Save;
  try {
    s = saveGame();
    const sliced = slice.mock.contexts.filter((c) => live.has(c)).length;
    expect(sliced).toBe(columns);
    expect(Object.keys(clone.mock.calls[0][0] as object)).not.toContain('z'); // columns are not cloned a second time
    expect(Object.keys(clone.mock.calls[0][0] as object)).not.toContain('projs');
  } finally {
    slice.mockRestore();
    clone.mockRestore();
  }
  for (const part of [s.z.cols, s.projs.cols]) for (const a of Object.values(part)) expect(live.has(a)).toBe(false);
  const h = stateHash();
  s.z.cols.x?.fill(0); // scribbling on the save leaves the live game alone
  expect(stateHash()).toBe(h);
  const again = saveGame();
  newGame(2, 99);
  loadGame(again, { owned: true });
  expect(stateHash()).toBe(h);
});
