// Vitest: save slots round-trip typed arrays through IndexedDB (fake-indexeddb in Node), per slot and per database;
// saves of another version read as absent with the fault 'version'; without storage, or when the write aborts, they
// report the fault instead of rejecting.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createSaveSlots, saveFault } from './save-slots.ts';

type Save = { v: number; step: number; xs: Float32Array };

describe('createSaveSlots', () => {
  it('puts, gets and removes saves by slot; databases are separate', async () => {
    const a = createSaveSlots<Save>('game-a', 1);
    const b = createSaveSlots<Save>('game-b', 1);
    expect(await a.get('quick')).toBeUndefined();
    expect(await a.put('quick', { v: 1, step: 7, xs: new Float32Array([1.5, -2]) })).toBeNull();
    expect(await a.read('none')).toEqual({ problem: 'none', detail: '' });
    await a.put('auto', { v: 1, step: 9, xs: new Float32Array(0) });
    const got = await a.get('quick');
    expect(got?.step).toBe(7);
    expect(got?.xs).toBeInstanceOf(Float32Array);
    expect(Array.from(got?.xs ?? [])).toEqual([1.5, -2]);
    expect(await b.get('quick')).toBeUndefined();
    await a.remove('quick');
    expect(await a.get('quick')).toBeUndefined();
    expect((await a.get('auto'))?.step).toBe(9);
  });

  it('a save from another version reads as absent', async () => {
    await createSaveSlots<Save>('game-c', 1).put('auto', { v: 1, step: 3, xs: new Float32Array(0) });
    expect(await createSaveSlots<Save>('game-c', 2).get('auto')).toBeUndefined();
    expect(await createSaveSlots<Save>('game-c', 2).read('auto')).toEqual({ problem: 'version', detail: 'v1' });
    expect((await createSaveSlots<Save>('game-c', 1).get('auto'))?.step).toBe(3);
  });

  it('without storage (a sandboxed iframe) put returns false, get undefined, and nothing rejects', async () => {
    const open = vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const a = createSaveSlots<Save>('game-a', 1);
    expect((await a.put('quick', { v: 1, step: 1, xs: new Float32Array(0) }))?.problem).toBe('unavailable');
    expect(await a.get('quick')).toBeUndefined();
    expect(await a.read('quick')).toMatchObject({ problem: 'unavailable' });
    await a.remove('quick');
    open.mockRestore();
  });

  it('a write whose transaction aborts after the request succeeded (quota) reports failure', async () => {
    const a = createSaveSlots<Save>('game-d', 1);
    const put = IDBObjectStore.prototype.put;
    const spy = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
      const req = put.apply(this, args);
      req.addEventListener('success', () => this.transaction.abort());
      return req;
    });
    expect((await a.put('quick', { v: 1, step: 1, xs: new Float32Array(0) }))?.problem).toBe('full');
    spy.mockRestore();
    expect(await a.get('quick')).toBeUndefined();
  });

  it('saveFault names quota, blocked storage and any other error with what it said', () => {
    expect(saveFault(new DOMException('no room', 'QuotaExceededError')).problem).toBe('full');
    expect(saveFault(new DOMException('x', 'SecurityError')).problem).toBe('unavailable');
    expect(saveFault('Access is denied. (os error 5)')).toEqual({
      problem: 'error',
      detail: 'Access is denied. (os error 5)',
    });
  });
});
