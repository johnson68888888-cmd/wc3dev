// Desktop save slots and their messages: a disk error, a broken file and an old save each say their own cause.
import { afterEach, describe, expect, it } from 'vitest';
import { saveFaultText } from '../hud/save-fault.ts';
import { packBinary } from './save-pack.ts';
import { createTauriSlots } from './tauri-slots.ts';

type Rec = { v: number; n: number };
type Shell = (cmd: string, args?: unknown) => Promise<unknown>;
const g = globalThis as { window?: unknown };
const withShell = (invoke: Shell): void => {
  g.window = { __TAURI_INTERNALS__: { invoke } };
};
const fileOf =
  (bytes: Uint8Array): Shell =>
  async () =>
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

afterEach(() => {
  delete g.window;
});

describe('desktop save slots', () => {
  it('reads a save of this version; an old one, an empty and a broken file each name their fault', async () => {
    withShell(fileOf(packBinary({ v: 2, n: 7 })));
    expect(await createTauriSlots<Rec>(2).read('s0')).toEqual({ save: { v: 2, n: 7 } });
    expect(await createTauriSlots<Rec>(3).read('s0')).toEqual({ problem: 'version', detail: 'v2' });
    withShell(fileOf(new Uint8Array(0)));
    expect(await createTauriSlots<Rec>(2).read('s0')).toMatchObject({ problem: 'none' });
    withShell(fileOf(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9])));
    expect(await createTauriSlots<Rec>(2).read('s0')).toMatchObject({ problem: 'broken' });
  });

  it("a write or read the shell refuses carries the shell's message", async () => {
    withShell(async () => {
      throw 'Access is denied. (os error 5)';
    });
    const f = await createTauriSlots<Rec>(2).put('s0', { v: 2, n: 1 });
    expect(f).toEqual({ problem: 'error', detail: 'Access is denied. (os error 5)' });
    expect(saveFaultText(f ?? { problem: 'none', detail: '' }, false)).toBe(
      '存档失败：读写出错：Access is denied. (os error 5)',
    );
    expect(await createTauriSlots<Rec>(2).read('s0')).toMatchObject({ problem: 'error' });
    withShell(async () => {
      throw 'There is not enough space on the disk. (os error 112)';
    });
    expect((await createTauriSlots<Rec>(2).put('s0', { v: 2, n: 1 }))?.problem).toBe('full');
  });

  it('messages: no save is plain, the rest say what went wrong', () => {
    expect(saveFaultText({ problem: 'none', detail: '' }, true)).toBe('没有存档');
    expect(saveFaultText({ problem: 'version', detail: 'v1' }, true)).toBe('读档失败：存档来自旧版本游戏，无法读取');
    expect(saveFaultText({ problem: 'broken', detail: '' }, true)).toBe('读档失败：存档文件已损坏');
    expect(saveFaultText({ problem: 'full', detail: '' }, false)).toBe('存档失败：存储空间不足');
  });
});
