// Desktop save slots: files the Rust shell (src-tauri) writes atomically off the UI thread, packed by save-pack.ts.
import { type SaveFault, type SaveSlots, savedOr, saveFault } from '@wc3dev/core';
import { tauriInvoke } from '../app/tauri.ts';
import { packBinary, unpackBinary } from './save-pack.ts';

/** A shell error as a fault: a full disk (Windows os error 112, Unix 28) reads as 'full'. */
function shellFault(err: unknown): SaveFault {
  const f = saveFault(err);
  return /os error (?:28|112)\b/.test(f.detail) ? { problem: 'full', detail: f.detail } : f;
}

/** Desktop slots; the shell's error messages come back as the fault's detail. */
export function createTauriSlots<T extends { v: number }>(version: number): SaveSlots<T> {
  const read = async (slot: string): Promise<{ save: T } | SaveFault> => {
    const inv = tauriInvoke();
    if (!inv) return { problem: 'unavailable', detail: '' };
    let buf: ArrayBuffer;
    try {
      buf = await inv<ArrayBuffer>('load_slot', { slot });
    } catch (err) {
      return shellFault(err);
    }
    if (!buf || buf.byteLength === 0) return { problem: 'none', detail: '' };
    let save: T | undefined;
    try {
      save = unpackBinary<T>(new Uint8Array(buf));
    } catch {
      save = undefined;
    }
    if (!save) return { problem: 'broken', detail: '' };
    return save.v === version ? { save } : { problem: 'version', detail: `v${save.v}` };
  };
  return {
    put: async (slot, save) => {
      const inv = tauriInvoke();
      if (!inv) return { problem: 'unavailable', detail: '' };
      try {
        await inv<boolean>('save_slot', packBinary(save), { headers: { 'x-slot': slot } });
        return null;
      } catch (err) {
        return shellFault(err);
      }
    },
    read,
    get: (slot) => savedOr(read(slot)),
    remove: async (slot) => {
      const inv = tauriInvoke();
      if (!inv) return;
      await inv<void>('delete_slot', { slot }).catch(() => {});
    },
  };
}
