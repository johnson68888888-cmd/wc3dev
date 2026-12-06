// Vitest: save slots round-trip typed arrays through IndexedDB (fake-indexeddb in Node), per slot and per database;
// without storage they report failure instead of rejecting.
import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createSaveSlots } from './save-slots.ts';

type Save = { step: number; xs: Float32Array };

describe('createSaveSlots', () => {
  it('puts, gets and removes saves by slot; databases are separate', async () => {
    const a = createSaveSlots<Save>('game-a');
    const b = createSaveSlots<Save>('game-b');
    expect(await a.get('quick')).toBeUndefined();
    expect(await a.put('quick', { step: 7, xs: new Float32Array([1.5, -2]) })).toBe(true);
    await a.put('auto', { step: 9, xs: new Float32Array(0) });
    const got = await a.get('quick');
    expect(got?.step).toBe(7);
    expect(got?.xs).toBeInstanceOf(Float32Array);
    expect(Array.from(got?.xs ?? [])).toEqual([1.5, -2]);
    expect(await b.get('quick')).toBeUndefined();
    await a.remove('quick');
    expect(await a.get('quick')).toBeUndefined();
    expect((await a.get('auto'))?.step).toBe(9);
  });

  it('without storage (a sandboxed iframe) put returns false, get undefined, and nothing rejects', async () => {
    const open = vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const a = createSaveSlots<Save>('game-a');
    expect(await a.put('quick', { step: 1, xs: new Float32Array(0) })).toBe(false);
    expect(await a.get('quick')).toBeUndefined();
    await a.remove('quick');
    open.mockRestore();
  });
});
